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
}, ie = (e, t) => e.concealed ? void 0 : t(e.item, !0), ae = (e, n) => {
	if (t(e.item)) return e.arranged ? ie(e, n) : {
		x: e.offset.x + e.item.x,
		y: e.offset.y + e.item.y,
		width: e.item.width,
		height: e.item.height
	};
}, oe = (e, n, r, i, a, o) => {
	let s = new Set(a ? [a, ...d(e, a).map((e) => e.id)] : []), c = ne(e).filter((a) => {
		let c = ae(a, o);
		return !c || !t(a.item) || a.item.hidden || a.item.locked || a.item.grouped && !s.has(a.item.id) || i.some((t) => f(e, a.item.id, t)) ? !1 : m(c, n, r);
	}), l = c[c.length - 1]?.item;
	return l && t(l) ? l : void 0;
}, se = (e, t) => {
	let n = s(e.items, t.id);
	n && (n.siblings[n.index] = t);
}, ce = (e, t) => e.filter((e) => t.has(e.id)), le = (e, t) => new Map(t.flatMap((t) => {
	let n = s(e.items, t);
	return n ? [[n.siblings, n.parent]] : [];
})), ue = (e, t) => {
	let n = new Set(t), r = le(e, t);
	for (let e of r.keys()) fe(e, n, "end");
}, de = (e, t) => {
	let n = new Set(t), r = le(e, t);
	for (let e of r.keys()) fe(e, n, "start");
}, fe = (e, t, n) => {
	let r = ce(e, t), i = e.filter((e) => !t.has(e.id));
	e.splice(0, e.length, ...n === "end" ? [...i, ...r] : [...r, ...i]);
}, pe = (e, t, n) => {
	let r = new Set(t), a = le(e, t);
	for (let [e, t] of a) {
		let a = i(t) === (n === "down"), o = a ? 1 : -1, s = e.map((e, t) => t);
		for (let t of a ? s.reverse() : s) {
			let n = e[t], i = e[t + o];
			n && i && r.has(n.id) && !r.has(i.id) && (e[t] = i, e[t + o] = n);
		}
	}
}, me = (e, t) => {
	let n = s(e, t);
	if (!n) return;
	let { siblings: r, parent: i, item: o } = n;
	return {
		place: a(r, i).indexOf(o) + 1,
		count: r.length
	};
}, he = {
	w: !0,
	h: !0,
	min_w: !0,
	min_h: !0,
	max_w: !0,
	max_h: !0,
	aspect_ratio: !0
}, ge = {
	...he,
	grow: !0,
	shrink: !0,
	align_self: !0
}, _e = {
	...he,
	span: !0,
	row_span: !0
}, ve = {
	flex: ge,
	grid: _e,
	masonry: he
}, ye = {
	...ge,
	..._e
}, be = (e) => e in ye, xe = (e, t) => be(e) && !(t && e in ve[t]), Se = (e) => t(e) && e.layoutRules && "display" in e.layoutRules ? e.layoutRules.display : void 0, Ce = (e, n) => {
	for (let r of e) {
		let e = Se(r);
		!n && !e && delete r.layoutRules;
		for (let e of Object.keys(r.layoutRules ?? {})) xe(e, n) && Reflect.deleteProperty(r.layoutRules ?? {}, e);
		t(r) && Ce(r.children, e);
	}
}, we = [
	"place",
	"align",
	"size",
	"fields",
	"rules",
	"request"
], Te = /* @__PURE__ */ new Set([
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
]), Ee = /* @__PURE__ */ new Set([
	"structure",
	"bring-to-front",
	"send-to-back",
	"move-up",
	"move-down"
]), De = /* @__PURE__ */ new Set([
	"nudge-left",
	"nudge-right",
	"nudge-up",
	"nudge-down"
]), Oe = (e) => we.some((t) => t === e), ke = {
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
}, Ae = (e) => ke[e] ?? "fields", je = (e) => be(e) ? "request" : "rules", Me = (e, i, a = () => !0) => {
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
		(h || p) && (s.add(e.id), o.add(e.id), g ? u.add(e.id) : h && i && !i[e.id] && (f ??= a(), f && u.add(e.id))), o.has(e.id) && m && o.add(m.id);
		let _ = m !== void 0 && r(m);
		_ && (c.add(e.id), e.locked && l.add(e.id)), (_ || h && !p) && (d.place.add(e.id), d.size.add(e.id), _ || d.fields.add(e.id)), _ || d.request.add(e.id), h && d.align.add(e.id), n(e) && o.has(e.id) && d.size.add(e.id), (!t(e) || n(e)) && d.rules.add(e.id);
	}
	return {
		withoutFrame: (e) => u.has(e),
		isInOrder: (e) => c.has(e),
		allows(e, t, n) {
			if (Oe(e)) return t.every((t) => !d[e].has(t));
			if (Te.has(e)) return !0;
			let r = De.has(e) && t.length > 0 && t.every((e) => c.has(e));
			return Ee.has(e) || r ? t.every((e) => !l.has(e)) : n && s.has(n) ? !1 : t.every((e) => !o.has(e));
		}
	};
}, Ne = (e, t, n) => n === "inside" ? t : s(e, t)?.parent?.id, Pe = "visible", Fe = (e) => typeof e == "string" && (e.includes("{{") || e.includes("{%")), Ie = (e) => {
	let t = e.trim();
	if (!t.startsWith("{{") || !t.endsWith("}}")) return !1;
	let n = t.slice(2, -2);
	return ![
		"{{",
		"}}",
		"{%",
		"%}"
	].some((e) => n.includes(e));
}, Le = "\\", Re = (e) => `'${e.replaceAll(Le, "\\\\").replaceAll("'", `${Le}'`)}'`, ze = (e) => typeof e == "string" ? `{{ ${Re(e)} }}` : typeof e == "boolean" || typeof e == "number" ? `{{ ${e} }}` : "{{ none }}", Be = (e, t) => {
	let { expressions: n = {} } = e, r = n[Pe];
	if (r !== void 0 && !Ie(r)) return {
		field: Pe,
		wrapperHelps: !1
	};
	if (e.kind !== "primitive") return;
	let { primitive: i } = e, a = t.find(({ type: e }) => e === i.type), o = a?.fields.filter(({ key: e }) => e in n) ?? [], s = o.find(({ key: e, shape: t }) => t === "points" || t === "coordinate" && !Ie(n[e]));
	if (s) return {
		field: s.key,
		wrapperHelps: !1
	};
	if (!a?.automaticPlacement) return {
		field: "type",
		wrapperHelps: !0
	};
	if ("rotation" in i && i.rotation) return {
		field: "rotation",
		wrapperHelps: !0
	};
	let c = o.find(({ key: e, shape: t }) => e === "rotation" || t === "coordinate");
	return c && {
		field: c.key,
		wrapperHelps: !0
	};
}, S = (e, t, n) => Math.max(t, Math.min(n, e)), Ve = (e, t, n = 0) => n + Math.round((e - n) / t) * t, He = [
	"nw",
	"n",
	"ne",
	"e",
	"se",
	"s",
	"sw",
	"w"
], Ue = (e) => e.includes("e") || e.includes("w"), We = (e) => e.includes("n") || e.includes("s"), Ge = (e, t, n, r) => r ? Ve(e, t, n) : Math.round(e), Ke = (e) => {
	if (e.startHandle) return e.originalEnd - e.areaStart;
	if (e.endHandle) return e.areaEnd - e.originalStart;
	let t = Math.min(e.originalCenter - e.areaStart, e.areaEnd - e.originalCenter);
	return Math.max(1, t * 2);
}, qe = (e, t, n, r, i) => e ? n + r - i : t ? n : n + (r - i) / 2, Je = ({ bounds: e, handle: t, deltaX: n, deltaY: r, minimumWidth: i, minimumHeight: a, area: o, snapOrigin: s = o, maximumSize: c, preserveAspect: l, snapSize: u, snapEnabled: d }) => {
	let f = c?.width ?? Infinity, p = c?.height ?? Infinity, m = o.x + o.width, h = o.y + o.height, g = e.x, _ = e.y, v = e.x + e.width, y = e.y + e.height, ee = g + e.width / 2, b = _ + e.height / 2, x = g, te = _, ne = v, re = y;
	if (t.includes("w") && (x = Ge(g + n, u, s.x, d)), t.includes("e") && (ne = Ge(v + n, u, s.x, d)), t.includes("n") && (te = Ge(_ + r, u, s.y, d)), t.includes("s") && (re = Ge(y + r, u, s.y, d)), t.includes("w") && (x = S(x, Math.max(o.x, v - f), v - i)), t.includes("e") && (ne = S(ne, g + i, Math.min(m, g + f))), t.includes("n") && (te = S(te, Math.max(o.y, y - p), y - a)), t.includes("s") && (re = S(re, _ + a, Math.min(h, _ + p))), !l) return {
		x: Math.round(x),
		y: Math.round(te),
		width: Math.round(ne - x),
		height: Math.round(re - te)
	};
	let ie = e.width / Math.max(1, e.height), ae = Math.max(i, ne - x), oe = Math.max(a, re - te), se = Math.abs(ae - e.width) / Math.max(1, e.width), ce = Math.abs(oe - e.height) / Math.max(1, e.height), le, ue;
	Ue(t) && (!We(t) || se >= ce) ? (le = ae, ue = le / ie) : (ue = oe, le = ue * ie);
	let de = Math.min(f, Ke({
		startHandle: t.includes("w"),
		endHandle: t.includes("e"),
		originalStart: g,
		originalEnd: v,
		originalCenter: ee,
		areaStart: o.x,
		areaEnd: m
	})), fe = Math.min(p, Ke({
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
}, Ye = (e, t, n, r) => {
	let i = qe(r.includes("w"), r.includes("e"), e.x, e.width, t), a = qe(r.includes("n"), r.includes("s"), e.y, e.height, n);
	return {
		x: Math.round(i),
		y: Math.round(a),
		width: t,
		height: n
	};
}, Xe = {
	l: 0,
	m: .5,
	r: 1
}, Ze = {
	a: 0,
	t: 0,
	m: .5,
	s: .8,
	b: 1,
	d: 1
}, Qe = (e, t) => {
	let n = e && e.length === 2 ? e : t;
	return {
		x: Xe[n[0]] ?? 0,
		y: Ze[n[1]] ?? 0
	};
}, $e = (e, t, n, r) => ({
	x: Math.round(e - n.width * r.x),
	y: Math.round(t - n.height * r.y),
	width: n.width,
	height: n.height
}), et = (e) => "x_end" in e, tt = 21, nt = "lt", rt = "lm", it = "la", at = .62, ot = 1.25, st = (e) => [
	"text",
	"multiline",
	"qrcode",
	"debug_grid"
].includes(e.type), ct = (e, t) => {
	let n = e.split("\n"), r = Math.max(...n.map((e) => e.length));
	return {
		width: Math.max(t, Math.round(r * t * at)),
		height: Math.max(1, Math.round(n.length * t * ot))
	};
}, lt = (e, t) => {
	let n = ct(e.value, e.size), r = t ?? {
		width: e.max_width ? Math.min(n.width, e.max_width) : n.width,
		height: n.height
	};
	return $e(e.x, e.y, r, Qe(e.anchor, nt));
}, ut = (e, t) => {
	let n = e.value.replaceAll("\n", "").split(e.delimiter), r = (n.length - 1) * e.offset_y, i = Math.max(...n.map((e) => e.length)), a = t ?? {
		width: Math.max(e.size, Math.round(i * e.size * at)),
		height: Math.round(e.size * ot) + r
	}, o = Qe(e.anchor, rt), s = a.height - r;
	return {
		x: Math.round(e.x - a.width * o.x),
		y: Math.round(e.y - s * o.y),
		width: a.width,
		height: a.height
	};
}, dt = (e) => $e(e.x, e.y, {
	width: e.size,
	height: e.size
}, Qe(e.anchor, it)), ft = (e) => e.size + (e.spacing ?? Math.floor(e.size / 4)), pt = {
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
}, mt = (e) => {
	let t = pt[e.direction], n = ft(e), r = Qe(e.anchor, it), i = {
		width: e.size,
		height: e.size
	}, a = $e(e.x, e.y, i, r), o = $e(e.x + t.x * n * (e.icons.length - 1), e.y + t.y * n * (e.icons.length - 1), i, r), s = Math.min(a.x, o.x), c = Math.min(a.y, o.y);
	return {
		x: s,
		y: c,
		width: Math.max(a.x, o.x) + e.size - s,
		height: Math.max(a.y, o.y) + e.size - c
	};
}, ht = (e) => ({
	x: Math.min(e.x_start, e.x_end),
	y: Math.min(e.y_start, e.y_end),
	width: Math.abs(e.x_end - e.x_start) + 1,
	height: Math.abs(e.y_end - e.y_start) + 1
}), gt = (e) => ({
	x: e.x - e.radius,
	y: e.y - e.radius,
	width: e.radius * 2 + 1,
	height: e.radius * 2 + 1
}), _t = (e) => ({
	x: e.x_start,
	y: e.y_start,
	width: (e.x_repeat - 1) * (e.x_size + e.x_offset) + e.x_size + 1,
	height: (e.y_repeat - 1) * (e.y_size + e.y_offset) + e.y_size + 1
}), vt = (e) => {
	let t = e.points.map(([e]) => e), n = e.points.map(([, e]) => e), r = Math.min(...t), i = Math.min(...n);
	return {
		x: r,
		y: i,
		width: Math.max(...t) - r + 1,
		height: Math.max(...n) - i + 1
	};
}, yt = (e, t) => {
	let n = t?.width ?? (tt + e.border * 2) * e.boxsize;
	return {
		x: e.x,
		y: e.y,
		width: n,
		height: n
	};
}, bt = (e, t) => ({
	...e,
	width: Math.max(1, Math.round(e.width * t)),
	height: Math.max(1, Math.round(e.height * t))
}), xt = (e, t, n) => {
	if ((e.type === "text" || e.type === "multiline") && t.type === e.type) return bt(n, t.size / e.size);
	if (e.type === "qrcode" && t.type === "qrcode") {
		let r = (n.width / e.boxsize - 2 * e.border + 2 * t.border) * t.boxsize;
		return {
			...n,
			width: r,
			height: r
		};
	}
	return n;
}, St = (e, t) => {
	switch (e.type) {
		case "text": return lt(e, t);
		case "multiline": return ut(e, t);
		case "rectangle":
		case "ellipse":
		case "line":
		case "progress_bar":
		case "plot": return ht(e);
		case "rectangle_pattern": return _t(e);
		case "polygon": return vt(e);
		case "circle":
		case "arc": return gt(e);
		case "icon": return dt(e);
		case "icon_sequence": return mt(e);
		case "qrcode": return yt(e, t);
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
}, Ct = (e, t, n) => {
	if (!("anchor" in e) || !("x" in e)) return;
	let r = St(e, n);
	e.anchor = t;
	let i = St(e, n);
	wt(e, r.x - i.x, r.y - i.y);
}, wt = (e, t, n) => {
	if (et(e)) {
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
}, Tt = 6, Et = 256, Dt = 8, Ot = (e, t) => t ? Math.max(1, Math.round(t.width / e.boxsize)) : 21 + e.border * 2, kt = (e, t, n) => {
	let r = t / e.size, i = St(e, n);
	return {
		x: i.x,
		y: i.y,
		width: Math.max(1, Math.round(i.width * r)),
		height: Math.max(1, Math.round(i.height * r))
	};
}, At = (e, t) => {
	switch (e.type) {
		case "circle":
		case "arc": return {
			minimumWidth: 3,
			minimumHeight: 3,
			intrinsicAspect: !0
		};
		case "qrcode": {
			let n = Ot(e, t);
			return {
				minimumWidth: n,
				minimumHeight: n,
				intrinsicAspect: !0
			};
		}
		case "icon":
		case "icon_sequence": return {
			minimumWidth: Dt,
			minimumHeight: Dt,
			intrinsicAspect: !0
		};
		case "text":
		case "multiline": {
			let n = kt(e, Tt, t);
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
}, jt = (e) => e.type !== "debug_grid", Mt = (e, { requested: t }, n) => {
	let r = t.x + t.width - 1, i = t.y + t.height - 1;
	if (e.type !== "line") {
		e.x_start = t.x, e.y_start = t.y, e.x_end = r, e.y_end = i;
		return;
	}
	let a = e.x_start <= e.x_end, o = e.y_start <= e.y_end;
	e.x_start = a ? t.x : r, e.x_end = a ? r : t.x, e.y_start = o ? t.y : i, e.y_end = o ? i : t.y, e.x_start === e.x_end && e.y_start === e.y_end && (e.x_end = Math.min(n - 1, e.x_start + 1));
}, Nt = (e, { requested: t, handle: n }) => {
	let r = Math.max(1, Math.floor((Math.min(t.width, t.height) - 1) / 2)), i = r * 2 + 1, a = Ye(t, i, i, n);
	e.x = a.x + r, e.y = a.y + r, e.radius = r;
}, Pt = (e, { requested: t, handle: n, measured: r }) => {
	let i = Ot(e, r);
	e.boxsize = S(Math.floor(Math.min(t.width, t.height) / i), 1, 16);
	let a = i * e.boxsize, o = Ye(t, a, a, n);
	e.x = o.x, e.y = o.y;
}, Ft = (e, t, n) => wt(e, n.x - t.x, n.y - t.y), It = (e, { requested: t, before: n, handle: r }) => {
	let i = e.size, a = e.type === "icon" ? Math.min(t.width, t.height) / Math.max(1, i) : t.width / Math.max(1, n.width);
	e.size = S(Math.round(i * a), Dt, 256), e.type === "icon_sequence" && e.spacing !== null && (e.spacing = Math.round(e.spacing * e.size / i));
	let o = St(e);
	Ft(e, o, Ye(t, o.width, o.height, r));
}, Lt = (e, { requested: t, before: n, handle: r, measured: i }) => {
	let a = e.size, o = S(Math.round(a * t.width / Math.max(1, n.width)), Tt, Et), s = kt(e, o, i);
	e.size = o, e.type === "multiline" && (e.offset_y = Math.max(1, Math.round(e.offset_y * o / a)));
	let c = St(e, s);
	Ft(e, c, Ye(t, c.width, c.height, r));
}, Rt = (e, t, n) => Math.max(1, Math.floor((e - 1 - (t - 1) * n) / t)), zt = (e, { requested: t }) => {
	e.x_start = t.x, e.y_start = t.y, e.x_size = Rt(t.width, e.x_repeat, e.x_offset), e.y_size = Rt(t.height, e.y_repeat, e.y_offset);
}, Bt = (e, { requested: t, before: n }) => {
	let r = (t.width - 1) / Math.max(1, n.width - 1), i = (t.height - 1) / Math.max(1, n.height - 1);
	e.points = e.points.map(([e, a]) => [Math.round(t.x + (e - n.x) * r), Math.round(t.y + (a - n.y) * i)]);
}, Vt = (e, t) => {
	if (et(e)) {
		Mt(e, t, t.displayWidth);
		return;
	}
	switch (e.type) {
		case "circle":
		case "arc":
			Nt(e, t);
			return;
		case "qrcode":
			Pt(e, t);
			return;
		case "icon":
		case "icon_sequence":
			It(e, t);
			return;
		case "text":
		case "multiline":
			Lt(e, t);
			return;
		case "rectangle_pattern":
			zt(e, t);
			return;
		case "polygon":
			Bt(e, t);
			return;
		case "dlimg":
			e.x = t.requested.x, e.y = t.requested.y, e.xsize = t.requested.width, e.ysize = t.requested.height;
			return;
		case "debug_grid": return;
	}
}, Ht = (e) => 2 * e, Ut = (e) => [-e, 2 * e], Wt = (e, t, n, r) => e === "display_width" ? r(t.width) : e === "display_height" ? r(t.height) : e === "display_shorter_side" ? r(Math.min(t.width, t.height)) : e ?? n, Gt = (e, t, n) => Wt(e, t, n, Ht), Kt = (e, t, n) => Wt(e, t, n, (e) => e), qt = (e, t) => e.default === void 0 ? e.nullable || e.optional ? null : 0 : e.shape !== "number" || typeof e.default != "number" ? structuredClone(e.default) : S(e.default, Kt(e.min, t, -Infinity), Kt(e.max, t, Infinity)), Jt = (e, t, n) => {
	if (!Array.isArray(e)) return;
	let [r] = e, [i, a] = Array.isArray(r) ? r : [0, 0];
	e.forEach((r, o) => {
		Array.isArray(r) && (e[o] = [t + r[0] - i, n + r[1] - a]);
	});
}, Yt = (e, t, n) => {
	let { x: r, y: i, displayWidth: a, displayHeight: o } = n;
	switch (e.geometry) {
		case "canvas": return;
		case "pattern":
			t.x_start = r, t.y_start = i;
			return;
		case "points":
			Jt(t.points, r, i);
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
}, Xt = (e, t) => {
	if (!e) return;
	let n = {
		width: t.displayWidth,
		height: t.displayHeight
	}, r = { type: e.type };
	for (let t of e.fields) r[t.key] = qt(t, n);
	return Yt(e, r, t), r;
}, Zt = (e) => Math.sqrt(e.sx * e.sy), Qt = (e, t, n) => Math.max(n, Math.round(e * t)), $t = (e, t) => {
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
				let i = e.min === 0 && n === 0 ? 0 : 1, a = Gt(e.max, t.display, Infinity);
				r[e.key] = S(Qt(n, Zt(t), i), i, a);
			}
		}
	}
	Object.assign(e.primitive, r), en(e);
}, en = (e) => {
	let t = e.primitive;
	if (et(t)) {
		if (t.type === "line") {
			t.x_start === t.x_end && t.y_start === t.y_end && (t.x_end += 1);
			return;
		}
		t.x_end <= t.x_start && (t.x_end = t.x_start + 1), t.y_end <= t.y_start && (t.y_end = t.y_start + 1);
	}
}, tn = (e, t) => {
	e.x = Math.round(e.x * t.sx), e.y = Math.round(e.y * t.sy), e.width = Qt(e.width, t.sx, 1), e.height = Qt(e.height, t.sy, 1);
}, nn = (e, t) => {
	if (e.kind === "primitive") {
		$t(e, t);
		return;
	}
	if (e.kind === "widget") {
		tn(e.frame, t), e.layout.padding = Qt(e.layout.padding, Zt(t), 0);
		return;
	}
	tn(e, t);
	for (let n of e.children) nn(n, t);
}, rn = (e, t, n, r, i) => {
	let a = {
		sx: t,
		sy: n,
		definitions: r,
		display: i
	};
	for (let t of e.children) nn(t, a);
}, C = (e, t) => e.kind === "widget" ? e.frame : e.kind === "container" ? {
	x: e.x,
	y: e.y,
	width: e.width,
	height: e.height
} : St(e.primitive, st(e.primitive) ? t : void 0), an = (e) => {
	let t = e.display.padding;
	return {
		x: t,
		y: t,
		width: e.display.width - t * 2,
		height: e.display.height - t * 2
	};
}, on = (e, t, n) => n ? Ve(e, t.display.snapSize, t.display.padding) : Math.round(e), w = (e, t, n) => {
	if (e.kind === "widget") {
		e.frame.x += t, e.frame.y += n;
		return;
	}
	if (e.kind === "container") {
		e.x += t, e.y += n;
		return;
	}
	wt(e.primitive, t, n);
}, sn = (e, t, n) => {
	let r = an(t), i = C(e, n);
	w(e, S(i.x, r.x, Math.max(r.x, r.x + r.width - i.width)) - i.x, S(i.y, r.y, Math.max(r.y, r.y + r.height - i.height)) - i.y), e.kind === "widget" && (e.frame.width = Math.min(e.frame.width, r.width), e.frame.height = Math.min(e.frame.height, r.height)), e.kind === "container" && (e.width = Math.min(e.width, r.width), e.height = Math.min(e.height, r.height));
}, cn = (e, t) => {
	if (e.kind === "primitive") return;
	let n = e.kind === "widget" ? e.frame : e;
	n.x = S(n.x, ...Ut(t.width)), n.y = S(n.y, ...Ut(t.height));
}, ln = (e, t, n) => [e - n, e + t], un = (e, t) => {
	let [n, r] = Ut(e.width), [i, a] = Ut(e.height), o = Math.min(n, t.x), s = Math.min(i, t.y), c = Math.max(r, t.x + t.width), l = Math.max(a, t.y + t.height);
	return {
		x: o,
		y: s,
		width: c - o,
		height: l - s
	};
}, dn = {
	width: 60,
	height: 48
}, fn = (e, t, n) => e.kind === "widget" ? {
	minimumWidth: t.width,
	minimumHeight: t.height,
	intrinsicAspect: !1
} : e.kind === "container" ? {
	minimumWidth: 8,
	minimumHeight: 8,
	intrinsicAspect: !1
} : At(e.primitive, n), pn = {
	n: "ne",
	e: "se",
	s: "se",
	w: "sw"
}, mn = (e, t, n, r, i, a, o) => {
	let s = C(e, o.measured), { minimumWidth: c, minimumHeight: l, intrinsicAspect: u } = fn(e, o.minSize ?? dn, o.measured), d = u ? pn[t] ?? t : t, f = Je({
		bounds: s,
		handle: d,
		deltaX: n,
		deltaY: r,
		minimumWidth: c,
		minimumHeight: l,
		area: un(a.display, s),
		snapOrigin: an(a),
		maximumSize: {
			width: Ht(a.display.width),
			height: Ht(a.display.height)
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
		}), e.grouped && rn(e, f.width / Math.max(1, s.width), f.height / Math.max(1, s.height), o.definitions ?? [], a.display);
		return;
	}
	jt(e.primitive) && Vt(e.primitive, {
		requested: f,
		before: s,
		handle: d,
		measured: o.measured,
		displayWidth: a.display.width,
		displayHeight: a.display.height
	});
}, hn = (e, t, n, r, i, a) => {
	let o = structuredClone(e);
	if (o.locked) return o;
	let s = a.offset ?? {
		x: 0,
		y: 0
	};
	return w(o, s.x, s.y), gn(o, t, n, r, i, a), w(o, -s.x, -s.y), o;
}, gn = (e, t, n, r, i, a) => {
	if (t.mode === "resize") {
		mn(e, t.handle, n, r, t.shiftKey, i, a);
		return;
	}
	let o = C(e, a.measured), s = an(i), c = S(on(o.x + n, i, a.snapEnabled), ...ln(s.x, s.width, o.width)), l = S(on(o.y + r, i, a.snapEnabled), ...ln(s.y, s.height, o.height));
	w(e, c - o.x, l - o.y);
}, _n = "{\n  \"bw\": {\n    \"schemes\": [\n      \"MONO\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  },\n  \"bwr\": {\n    \"schemes\": [\n      \"BWR\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      }\n    ]\n  },\n  \"bwy\": {\n    \"schemes\": [\n      \"BWY\"\n    ],\n    \"accent\": \"yellow\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      }\n    ]\n  },\n  \"bwry\": {\n    \"schemes\": [\n      \"BWRY\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      }\n    ]\n  },\n  \"spectra6\": {\n    \"schemes\": [\n      \"BWGBRY\",\n      \"BWGBRY_SPLIT\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      },\n      {\n        \"id\": \"blue\",\n        \"value\": \"blue\",\n        \"hex\": \"#0000ff\"\n      },\n      {\n        \"id\": \"green\",\n        \"value\": \"green\",\n        \"hex\": \"#00ff00\"\n      }\n    ]\n  },\n  \"seven_color\": {\n    \"schemes\": [\n      \"SEVEN_COLOR\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      },\n      {\n        \"id\": \"blue\",\n        \"value\": \"blue\",\n        \"hex\": \"#0000ff\"\n      },\n      {\n        \"id\": \"green\",\n        \"value\": \"green\",\n        \"hex\": \"#00ff00\"\n      },\n      {\n        \"id\": \"orange\",\n        \"value\": \"#ff8000\",\n        \"hex\": \"#ff8000\"\n      }\n    ]\n  },\n  \"grayscale4\": {\n    \"schemes\": [\n      \"GRAYSCALE_4\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"gray1\",\n        \"value\": \"#555555\",\n        \"hex\": \"#555555\"\n      },\n      {\n        \"id\": \"gray2\",\n        \"value\": \"#aaaaaa\",\n        \"hex\": \"#aaaaaa\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  },\n  \"grayscale16\": {\n    \"schemes\": [\n      \"GRAYSCALE_16\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"gray1\",\n        \"value\": \"#111111\",\n        \"hex\": \"#111111\"\n      },\n      {\n        \"id\": \"gray2\",\n        \"value\": \"#222222\",\n        \"hex\": \"#222222\"\n      },\n      {\n        \"id\": \"gray3\",\n        \"value\": \"#333333\",\n        \"hex\": \"#333333\"\n      },\n      {\n        \"id\": \"gray4\",\n        \"value\": \"#444444\",\n        \"hex\": \"#444444\"\n      },\n      {\n        \"id\": \"gray5\",\n        \"value\": \"#555555\",\n        \"hex\": \"#555555\"\n      },\n      {\n        \"id\": \"gray6\",\n        \"value\": \"#666666\",\n        \"hex\": \"#666666\"\n      },\n      {\n        \"id\": \"gray7\",\n        \"value\": \"#777777\",\n        \"hex\": \"#777777\"\n      },\n      {\n        \"id\": \"gray8\",\n        \"value\": \"#888888\",\n        \"hex\": \"#888888\"\n      },\n      {\n        \"id\": \"gray9\",\n        \"value\": \"#999999\",\n        \"hex\": \"#999999\"\n      },\n      {\n        \"id\": \"gray10\",\n        \"value\": \"#aaaaaa\",\n        \"hex\": \"#aaaaaa\"\n      },\n      {\n        \"id\": \"gray11\",\n        \"value\": \"#bbbbbb\",\n        \"hex\": \"#bbbbbb\"\n      },\n      {\n        \"id\": \"gray12\",\n        \"value\": \"#cccccc\",\n        \"hex\": \"#cccccc\"\n      },\n      {\n        \"id\": \"gray13\",\n        \"value\": \"#dddddd\",\n        \"hex\": \"#dddddd\"\n      },\n      {\n        \"id\": \"gray14\",\n        \"value\": \"#eeeeee\",\n        \"hex\": \"#eeeeee\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  }\n}\n", vn = Symbol.for("yaml.alias"), yn = Symbol.for("yaml.document"), bn = Symbol.for("yaml.map"), xn = Symbol.for("yaml.pair"), Sn = Symbol.for("yaml.scalar"), Cn = Symbol.for("yaml.seq"), wn = Symbol.for("yaml.node.type"), Tn = (e) => !!e && typeof e == "object" && e[wn] === vn, En = (e) => !!e && typeof e == "object" && e[wn] === yn, Dn = (e) => !!e && typeof e == "object" && e[wn] === bn, T = (e) => !!e && typeof e == "object" && e[wn] === xn, E = (e) => !!e && typeof e == "object" && e[wn] === Sn, On = (e) => !!e && typeof e == "object" && e[wn] === Cn;
function D(e) {
	if (e && typeof e == "object") switch (e[wn]) {
		case bn:
		case Cn: return !0;
	}
	return !1;
}
function O(e) {
	if (e && typeof e == "object") switch (e[wn]) {
		case vn:
		case bn:
		case Sn:
		case Cn: return !0;
	}
	return !1;
}
var kn = (e) => (E(e) || D(e)) && !!e.anchor, An = Symbol("break visit"), jn = Symbol("skip children"), Mn = Symbol("remove node");
function Nn(e, t) {
	let n = Fn(t);
	En(e) ? Pn(null, e.contents, n, Object.freeze([e])) === Mn && (e.contents = null) : Pn(null, e, n, Object.freeze([]));
}
Nn.BREAK = An, Nn.SKIP = jn, Nn.REMOVE = Mn;
function Pn(e, t, n, r) {
	let i = In(e, t, n, r);
	if (O(i) || T(i)) return Ln(e, r, i), Pn(e, i, n, r);
	if (typeof i != "symbol") {
		if (D(t)) {
			r = Object.freeze(r.concat(t));
			for (let e = 0; e < t.items.length; ++e) {
				let i = Pn(e, t.items[e], n, r);
				if (typeof i == "number") e = i - 1;
				else if (i === An) return An;
				else i === Mn && (t.items.splice(e, 1), --e);
			}
		} else if (T(t)) {
			r = Object.freeze(r.concat(t));
			let e = Pn("key", t.key, n, r);
			if (e === An) return An;
			e === Mn && (t.key = null);
			let i = Pn("value", t.value, n, r);
			if (i === An) return An;
			i === Mn && (t.value = null);
		}
	}
	return i;
}
function Fn(e) {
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
function In(e, t, n, r) {
	if (typeof n == "function") return n(e, t, r);
	if (Dn(t)) return n.Map?.(e, t, r);
	if (On(t)) return n.Seq?.(e, t, r);
	if (T(t)) return n.Pair?.(e, t, r);
	if (E(t)) return n.Scalar?.(e, t, r);
	if (Tn(t)) return n.Alias?.(e, t, r);
}
function Ln(e, t, n) {
	let r = t[t.length - 1];
	if (D(r)) r.items[e] = n;
	else if (T(r)) e === "key" ? r.key = n : r.value = n;
	else if (En(r)) r.contents = n;
	else {
		let e = Tn(r) ? "alias" : "scalar";
		throw Error(`Cannot replace node with ${e} parent`);
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/directives.js
var Rn = {
	"!": "%21",
	",": "%2C",
	"[": "%5B",
	"]": "%5D",
	"{": "%7B",
	"}": "%7D"
}, zn = (e) => e.replace(/[!,[\]{}]/g, (e) => Rn[e]), Bn = class e {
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
		for (let [t, n] of Object.entries(this.tags)) if (e.startsWith(n)) return t + zn(e.substring(n.length));
		return e[0] === "!" ? e : `!<${e}>`;
	}
	toString(e) {
		let t = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [], n = Object.entries(this.tags), r;
		if (e && n.length > 0 && O(e.contents)) {
			let t = {};
			Nn(e.contents, (e, n) => {
				O(n) && n.tag && (t[n.tag] = !0);
			}), r = Object.keys(t);
		} else r = [];
		for (let [i, a] of n) (i !== "!!" || a !== "tag:yaml.org,2002:") && (!e || r.some((e) => e.startsWith(a))) && t.push(`%TAG ${i} ${a}`);
		return t.join("\n");
	}
};
Bn.defaultYaml = {
	explicit: !1,
	version: "1.2"
}, Bn.defaultTags = { "!!": "tag:yaml.org,2002:" };
//#endregion
//#region node_modules/yaml/browser/dist/doc/anchors.js
function Vn(e) {
	if (/[\x00-\x19\s,[\]{}]/.test(e)) {
		let t = `Anchor must not contain whitespace or control characters: ${JSON.stringify(e)}`;
		throw Error(t);
	}
	return !0;
}
function Hn(e) {
	let t = /* @__PURE__ */ new Set();
	return Nn(e, { Value(e, n) {
		n.anchor && t.add(n.anchor);
	} }), t;
}
function Un(e, t) {
	for (let n = 1;; ++n) {
		let r = `${e}${n}`;
		if (!t.has(r)) return r;
	}
}
function Wn(e, t) {
	let n = [], r = /* @__PURE__ */ new Map(), i = null;
	return {
		onAnchor: (r) => {
			n.push(r), i ??= Hn(e);
			let a = Un(t, i);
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
function Gn(e, t, n, r) {
	if (r && typeof r == "object") {
		if (Array.isArray(r)) for (let t = 0, n = r.length; t < n; ++t) {
			let n = r[t], i = Gn(e, r, String(t), n);
			i === void 0 ? delete r[t] : i !== n && (r[t] = i);
		}
		else if (r instanceof Map) for (let t of Array.from(r.keys())) {
			let n = r.get(t), i = Gn(e, r, t, n);
			i === void 0 ? r.delete(t) : i !== n && r.set(t, i);
		}
		else if (r instanceof Set) for (let t of Array.from(r)) {
			let n = Gn(e, r, t, t);
			n === void 0 ? r.delete(t) : n !== t && (r.delete(t), r.add(n));
		}
		else for (let [t, n] of Object.entries(r)) {
			let i = Gn(e, r, t, n);
			i === void 0 ? delete r[t] : i !== n && (r[t] = i);
		}
	}
	return e.call(t, n, r);
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/toJS.js
function Kn(e, t, n) {
	if (Array.isArray(e)) return e.map((e, t) => Kn(e, String(t), n));
	if (e && typeof e.toJSON == "function") {
		if (!n || !kn(e)) return e.toJSON(t, n);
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
var qn = class {
	constructor(e) {
		Object.defineProperty(this, wn, { value: e });
	}
	clone() {
		let e = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		return this.range && (e.range = this.range.slice()), e;
	}
	toJS(e, { mapAsMap: t, maxAliasCount: n, onAnchor: r, reviver: i } = {}) {
		if (!En(e)) throw TypeError("A document argument is required");
		let a = {
			anchors: /* @__PURE__ */ new Map(),
			doc: e,
			keep: !0,
			mapAsMap: t === !0,
			mapKeyWarned: !1,
			maxAliasCount: typeof n == "number" ? n : 100
		}, o = Kn(this, "", a);
		if (typeof r == "function") for (let { count: e, res: t } of a.anchors.values()) r(t, e);
		return typeof i == "function" ? Gn(i, { "": o }, "", o) : o;
	}
}, Jn = class extends qn {
	constructor(e) {
		super(vn), this.source = e, Object.defineProperty(this, "tag", { set() {
			throw Error("Alias nodes cannot have tags");
		} });
	}
	resolve(e, t) {
		if (t?.maxAliasCount === 0) throw ReferenceError("Alias resolution is disabled");
		let n;
		t?.aliasResolveCache ? n = t.aliasResolveCache : (n = [], Nn(e, { Node: (e, t) => {
			(Tn(t) || kn(t)) && n.push(t);
		} }), t && (t.aliasResolveCache = n));
		let r;
		for (let e of n) {
			if (e === this) break;
			e.anchor === this.source && (r = e);
		}
		if (r && t) {
			let { anchors: e, doc: n, maxAliasCount: i } = t, a = e.get(r);
			/* istanbul ignore if */
			if (a ||= (Kn(r, null, t), e.get(r)), a?.res === void 0) throw ReferenceError("This should not happen: Alias anchor was not resolved?");
			if (i >= 0 && (a.count += 1, a.aliasCount === 0 && (a.aliasCount = Yn(n, r, e)), a.count * a.aliasCount > i)) throw ReferenceError("Excessive alias count indicates a resource exhaustion attack");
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
			if (Vn(this.source), e.options.verifyAliasOrder && !e.anchors.has(this.source)) {
				let e = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
				throw Error(e);
			}
			if (e.implicitKey) return `${r} `;
		}
		return r;
	}
};
function Yn(e, t, n) {
	if (Tn(t)) {
		let r = t.resolve(e), i = n && r && n.get(r);
		return i ? i.count * i.aliasCount : 0;
	}
	if (D(t)) {
		let r = 0;
		for (let i of t.items) {
			let t = Yn(e, i, n);
			t > r && (r = t);
		}
		return r;
	}
	if (T(t)) {
		let r = Yn(e, t.key, n), i = Yn(e, t.value, n);
		return Math.max(r, i);
	}
	return 1;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Scalar.js
var Xn = (e) => !e || typeof e != "function" && typeof e != "object", k = class extends qn {
	constructor(e) {
		super(Sn), this.value = e;
	}
	toJSON(e, t) {
		return t?.keep ? this.value : Kn(this.value, e, t);
	}
	toString() {
		return String(this.value);
	}
};
k.BLOCK_FOLDED = "BLOCK_FOLDED", k.BLOCK_LITERAL = "BLOCK_LITERAL", k.PLAIN = "PLAIN", k.QUOTE_DOUBLE = "QUOTE_DOUBLE", k.QUOTE_SINGLE = "QUOTE_SINGLE";
//#endregion
//#region node_modules/yaml/browser/dist/doc/createNode.js
var Zn = "tag:yaml.org,2002:";
function Qn(e, t, n) {
	if (t) {
		let e = n.filter((e) => e.tag === t), r = e.find((e) => !e.format) ?? e[0];
		if (!r) throw Error(`Tag ${t} not found`);
		return r;
	}
	return n.find((t) => t.identify?.(e) && !t.format);
}
function $n(e, t, n) {
	if (En(e) && (e = e.contents), O(e)) return e;
	if (T(e)) {
		let t = n.schema[bn].createNode?.(n.schema, null, n);
		return t.items.push(e), t;
	}
	(e instanceof String || e instanceof Number || e instanceof Boolean || typeof BigInt < "u" && e instanceof BigInt) && (e = e.valueOf());
	let { aliasDuplicateObjects: r, onAnchor: i, onTagObj: a, schema: o, sourceObjects: s } = n, c;
	if (r && e && typeof e == "object") {
		if (c = s.get(e), c) return c.anchor ?? (c.anchor = i(e)), new Jn(c.anchor);
		c = {
			anchor: null,
			node: null
		}, s.set(e, c);
	}
	t?.startsWith("!!") && (t = Zn + t.slice(2));
	let l = Qn(e, t, o.tags);
	if (!l) {
		if (e && typeof e.toJSON == "function" && (e = e.toJSON()), !e || typeof e != "object") {
			let t = new k(e);
			return c && (c.node = t), t;
		}
		l = e instanceof Map ? o[bn] : Symbol.iterator in Object(e) ? o[Cn] : o[bn];
	}
	a && (a(l), delete n.onTagObj);
	let u = l?.createNode ? l.createNode(n.schema, e, n) : typeof l?.nodeClass?.from == "function" ? l.nodeClass.from(n.schema, e, n) : new k(e);
	return t ? u.tag = t : l.default || (u.tag = l.tag), c && (c.node = u), u;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Collection.js
function er(e, t, n) {
	let r = n;
	for (let e = t.length - 1; e >= 0; --e) {
		let n = t[e];
		if (typeof n == "number" && Number.isInteger(n) && n >= 0) {
			let e = [];
			e[n] = r, r = e;
		} else r = /* @__PURE__ */ new Map([[n, r]]);
	}
	return $n(r, void 0, {
		aliasDuplicateObjects: !1,
		keepUndefined: !1,
		onAnchor: () => {
			throw Error("This should not happen, please report a bug.");
		},
		schema: e,
		sourceObjects: /* @__PURE__ */ new Map()
	});
}
var tr = (e) => e == null || typeof e == "object" && !!e[Symbol.iterator]().next().done, nr = class extends qn {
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
		if (tr(e)) this.add(t);
		else {
			let [n, ...r] = e, i = this.get(n, !0);
			if (D(i)) i.addIn(r, t);
			else if (i === void 0 && this.schema) this.set(n, er(this.schema, r, t));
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
			else if (e === void 0 && this.schema) this.set(n, er(this.schema, r, t));
			else throw Error(`Expected YAML collection at ${n}. Remaining path: ${r}`);
		}
	}
}, rr = (e) => e.replace(/^(?!$)(?: $)?/gm, "#");
function ir(e, t) {
	return /^\n+$/.test(e) ? e.substring(1) : t ? e.replace(/^(?! *$)/gm, t) : e;
}
var ar = (e, t, n) => e.endsWith("\n") ? ir(n, t) : n.includes("\n") ? "\n" + ir(n, t) : (e.endsWith(" ") ? "" : " ") + n, or = "flow", sr = "block", cr = "quoted";
function lr(e, t, n = "flow", { indentAtStart: r, lineWidth: i = 80, minContentWidth: a = 20, onFold: o, onOverflow: s } = {}) {
	if (!i || i < 0) return e;
	i < a && (a = 0);
	let c = Math.max(1 + a, 1 + i - t.length);
	if (e.length <= c) return e;
	let l = [], u = {}, d = i - t.length;
	typeof r == "number" && (r > i - Math.max(2, a) ? l.push(0) : d = i - r);
	let f, p, m = !1, h = -1, g = -1, _ = -1;
	n === "block" && (h = ur(e, h, t.length), h !== -1 && (d = h + c));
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
		if (r === "\n") n === "block" && (h = ur(e, h, t.length)), d = h + t.length + c, f = void 0;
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
function ur(e, t, n) {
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
var dr = (e, t) => ({
	indentAtStart: t ? e.indent.length : e.indentAtStart,
	lineWidth: e.options.lineWidth,
	minContentWidth: e.options.minContentWidth
}), fr = (e) => /^(%|---|\.\.\.)/m.test(e);
function pr(e, t, n) {
	if (!t || t < 0) return !1;
	let r = t - n, i = e.length;
	if (i <= r) return !1;
	for (let t = 0, n = 0; t < i; ++t) if (e[t] === "\n") {
		if (t - n > r) return !0;
		if (n = t + 1, i - n <= r) return !1;
	}
	return !0;
}
function mr(e, t) {
	let n = JSON.stringify(e);
	if (t.options.doubleQuotedAsJSON) return n;
	let { implicitKey: r } = t, i = t.options.doubleQuotedMinMultiLineLength, a = t.indent || (fr(e) ? "  " : ""), o = "", s = 0;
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
	return o = s ? o + n.slice(s) : n, r ? o : lr(o, a, cr, dr(t, !1));
}
function hr(e, t) {
	if (t.options.singleQuote === !1 || t.implicitKey && e.includes("\n") || /[ \t]\n|\n[ \t]/.test(e)) return mr(e, t);
	let n = t.indent || (fr(e) ? "  " : ""), r = "'" + e.replace(/'/g, "''").replace(/\n+/g, `$&\n${n}`) + "'";
	return t.implicitKey ? r : lr(r, n, or, dr(t, !1));
}
function gr(e, t) {
	let { singleQuote: n } = t.options, r;
	if (n === !1) r = mr;
	else {
		let t = e.includes("\""), i = e.includes("'");
		r = t && !i ? hr : i && !t ? mr : n ? hr : mr;
	}
	return r(e, t);
}
var _r;
try {
	_r = /* @__PURE__ */ RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
	_r = /\n+(?!\n|$)/g;
}
function vr({ comment: e, type: t, value: n }, r, i, a) {
	let { blockQuote: o, commentString: s, lineWidth: c } = r.options;
	if (!o || /\n[\t ]+$/.test(n)) return gr(n, r);
	let l = r.indent || (r.forceBlockIndent || fr(n) ? "  " : ""), u = o === "literal" ? !0 : o === "folded" || t === k.BLOCK_FOLDED ? !1 : t === k.BLOCK_LITERAL || !pr(n, c, l.length);
	if (!n) return u ? "|\n" : ">\n";
	let d, f;
	for (f = n.length; f > 0; --f) {
		let e = n[f - 1];
		if (e !== "\n" && e !== "	" && e !== " ") break;
	}
	let p = n.substring(f), m = p.indexOf("\n");
	m === -1 ? d = "-" : n === p || m !== p.length - 1 ? (d = "+", a && a()) : d = "", p &&= (n = n.slice(0, -p.length), p[p.length - 1] === "\n" && (p = p.slice(0, -1)), p.replace(_r, `$&${l}`));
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
		let e = n.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${l}`), i = !1, a = dr(r, !0);
		o !== "folded" && t !== k.BLOCK_FOLDED && (a.onOverflow = () => {
			i = !0;
		});
		let s = lr(`${v}${e}${p}`, l, sr, a);
		if (!i) return `>${y}\n${l}${s}`;
	}
	return n = n.replace(/\n+/g, `$&${l}`), `|${y}\n${l}${v}${n}${p}`;
}
function yr(e, t, n, r) {
	let { type: i, value: a } = e, { actualString: o, implicitKey: s, indent: c, indentStep: l, inFlow: u } = t;
	if (s && a.includes("\n") || u && /[[\]{},]/.test(a)) return gr(a, t);
	if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(a)) return s || u || !a.includes("\n") ? gr(a, t) : vr(e, t, n, r);
	if (!s && !u && i !== k.PLAIN && a.includes("\n")) return vr(e, t, n, r);
	if (fr(a)) {
		if (c === "") return t.forceBlockIndent = !0, vr(e, t, n, r);
		if (s && c === l) return gr(a, t);
	}
	let d = a.replace(/\n+/g, `$&\n${c}`);
	if (o) {
		let e = (e) => e.default && e.tag !== "tag:yaml.org,2002:str" && e.test?.test(d), { compat: n, tags: r } = t.doc.schema;
		if (r.some(e) || n?.some(e)) return gr(a, t);
	}
	return s ? d : lr(d, c, or, dr(t, !1));
}
function br(e, t, n, r) {
	let { implicitKey: i, inFlow: a } = t, o = typeof e.value == "string" ? e : Object.assign({}, e, { value: String(e.value) }), { type: s } = e;
	s !== k.QUOTE_DOUBLE && /[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(o.value) && (s = k.QUOTE_DOUBLE);
	let c = (e) => {
		switch (e) {
			case k.BLOCK_FOLDED:
			case k.BLOCK_LITERAL: return i || a ? gr(o.value, t) : vr(o, t, n, r);
			case k.QUOTE_DOUBLE: return mr(o.value, t);
			case k.QUOTE_SINGLE: return hr(o.value, t);
			case k.PLAIN: return yr(o, t, n, r);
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
function xr(e, t) {
	let n = Object.assign({
		blockQuote: !0,
		commentString: rr,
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
function Sr(e, t) {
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
function Cr(e, t, { anchors: n, doc: r }) {
	if (!r.directives) return "";
	let i = [], a = (E(e) || D(e)) && e.anchor;
	a && Vn(a) && (n.add(a), i.push(`&${a}`));
	let o = e.tag ?? (t.default ? null : t.tag);
	return o && i.push(r.directives.tagString(o)), i.join(" ");
}
function wr(e, t, n, r) {
	if (T(e)) return e.toString(t, n, r);
	if (Tn(e)) {
		if (t.doc.directives) return e.toString(t);
		if (t.resolvedAliases?.has(e)) throw TypeError("Cannot stringify circular structure without alias nodes");
		t.resolvedAliases ? t.resolvedAliases.add(e) : t.resolvedAliases = /* @__PURE__ */ new Set([e]), e = e.resolve(t.doc);
	}
	let i, a = O(e) ? e : t.doc.createNode(e, { onTagObj: (e) => i = e });
	i ??= Sr(t.doc.schema.tags, a);
	let o = Cr(a, i, t);
	o.length > 0 && (t.indentAtStart = (t.indentAtStart ?? 0) + o.length + 1);
	let s = typeof i.stringify == "function" ? i.stringify(a, t, n, r) : E(a) ? br(a, t, n, r) : a.toString(t, n, r);
	return o ? E(a) || s[0] === "{" || s[0] === "[" ? `${o} ${s}` : `${o}\n${t.indent}${s}` : s;
}
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyPair.js
function Tr({ key: e, value: t }, n, r, i) {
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
	let m = !1, h = !1, g = wr(e, n, () => m = !0, () => h = !0);
	if (!p && !n.inFlow && g.length > 1024) {
		if (d) throw Error("With simple keys, single line scalar must not span more than 1024 characters");
		p = !0;
	}
	if (n.inFlow) {
		if (a || t == null) return m && r && r(), g === "" ? "?" : p ? `? ${g}` : g;
	} else if (a && !d || t == null && p) return g = `? ${g}`, f && !m ? g += ar(g, n.indent, l(f)) : h && i && i(), g;
	m && (f = null), p ? (f && (g += ar(g, n.indent, l(f))), g = `? ${g}\n${s}:`) : (g = `${g}:`, f && (g += ar(g, n.indent, l(f))));
	let _, v, y;
	O(t) ? (_ = !!t.spaceBefore, v = t.commentBefore, y = t.comment) : (_ = !1, v = null, y = null, t && typeof t == "object" && (t = o.createNode(t))), n.implicitKey = !1, !p && !f && E(t) && (n.indentAtStart = g.length + 1), h = !1, !u && c.length >= 2 && !n.inFlow && !p && On(t) && !t.flow && !t.tag && !t.anchor && (n.indent = n.indent.substring(2));
	let ee = !1, b = wr(t, n, () => ee = !0, () => h = !0), x = " ";
	if (f || _ || v) {
		if (x = _ ? "\n" : "", v) {
			let e = l(v);
			x += `\n${ir(e, n.indent)}`;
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
	return g += x + b, n.inFlow ? ee && r && r() : y && !ee ? g += ar(g, n.indent, l(y)) : h && i && i(), g;
}
//#endregion
//#region node_modules/yaml/browser/dist/log.js
function Er(e, t) {
	(e === "debug" || e === "warn") && console.warn(t);
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var Dr = "<<", Or = {
	identify: (e) => e === Dr || typeof e == "symbol" && e.description === Dr,
	default: "key",
	tag: "tag:yaml.org,2002:merge",
	test: /^<<$/,
	resolve: () => Object.assign(new k(Symbol(Dr)), { addToJSMap: Ar }),
	stringify: () => Dr
}, kr = (e, t) => (Or.identify(t) || E(t) && (!t.type || t.type === k.PLAIN) && Or.identify(t.value)) && e?.doc.schema.tags.some((e) => e.tag === Or.tag && e.default);
function Ar(e, t, n) {
	let r = Mr(e, n);
	if (On(r)) for (let n of r.items) jr(e, t, n);
	else if (Array.isArray(r)) for (let n of r) jr(e, t, n);
	else jr(e, t, r);
}
function jr(e, t, n) {
	let r = Mr(e, n);
	if (!Dn(r)) throw Error("Merge sources must be maps or map aliases");
	let i = r.toJSON(null, e, Map);
	for (let [e, n] of i) t instanceof Map ? t.has(e) || t.set(e, n) : t instanceof Set ? t.add(e) : Object.prototype.hasOwnProperty.call(t, e) || Object.defineProperty(t, e, {
		value: n,
		writable: !0,
		enumerable: !0,
		configurable: !0
	});
	return t;
}
function Mr(e, t) {
	return e && Tn(t) ? t.resolve(e.doc, e) : t;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function Nr(e, t, { key: n, value: r }) {
	if (O(n) && n.addToJSMap) n.addToJSMap(e, t, r);
	else if (kr(e, n)) Ar(e, t, r);
	else {
		let i = Kn(n, "", e);
		if (t instanceof Map) t.set(i, Kn(r, i, e));
		else if (t instanceof Set) t.add(i);
		else {
			let a = Pr(n, i, e), o = Kn(r, a, e);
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
function Pr(e, t, n) {
	if (t === null) return "";
	if (typeof t != "object") return String(t);
	if (O(e) && n?.doc) {
		let t = xr(n.doc, {});
		t.anchors = /* @__PURE__ */ new Set();
		for (let e of n.anchors.keys()) t.anchors.add(e.anchor);
		t.inFlow = !0, t.inStringifyKey = !0;
		let r = e.toString(t);
		if (!n.mapKeyWarned) {
			let e = JSON.stringify(r);
			e.length > 40 && (e = e.substring(0, 36) + "...\""), Er(n.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${e}. Set mapAsMap: true to use object keys.`), n.mapKeyWarned = !0;
		}
		return r;
	}
	return JSON.stringify(t);
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Pair.js
function Fr(e, t, n) {
	return new Ir($n(e, void 0, n), $n(t, void 0, n));
}
var Ir = class e {
	constructor(e, t = null) {
		Object.defineProperty(this, wn, { value: xn }), this.key = e, this.value = t;
	}
	clone(t) {
		let { key: n, value: r } = this;
		return O(n) && (n = n.clone(t)), O(r) && (r = r.clone(t)), new e(n, r);
	}
	toJSON(e, t) {
		return Nr(t, t?.mapAsMap ? /* @__PURE__ */ new Map() : {}, this);
	}
	toString(e, t, n) {
		return e?.doc ? Tr(this, e, t, n) : JSON.stringify(this);
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function Lr(e, t, n) {
	return (t.inFlow ?? e.flow ? zr : Rr)(e, t, n);
}
function Rr({ comment: e, items: t }, n, { blockItemPrefix: r, flowChars: i, itemIndent: a, onChompKeep: o, onComment: s }) {
	let { indent: c, options: { commentString: l } } = n, u = Object.assign({}, n, {
		indent: a,
		type: null
	}), d = !1, f = [];
	for (let e = 0; e < t.length; ++e) {
		let i = t[e], o = null;
		if (O(i)) !d && i.spaceBefore && f.push(""), Br(n, f, i.commentBefore, d), i.comment && (o = i.comment);
		else if (T(i)) {
			let e = O(i.key) ? i.key : null;
			e && (!d && e.spaceBefore && f.push(""), Br(n, f, e.commentBefore, d));
		}
		d = !1;
		let s = wr(i, u, () => o = null, () => d = !0);
		o && (s += ar(s, a, l(o))), d && o && (d = !1), f.push(r + s);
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
	return e ? (p += "\n" + ir(l(e), c), s && s()) : d && o && o(), p;
}
function zr({ items: e }, t, { flowChars: n, itemIndent: r }) {
	let { indent: i, indentStep: a, flowCollectionPadding: o, options: { commentString: s } } = t;
	r += a;
	let c = Object.assign({}, t, {
		indent: r,
		inFlow: !0,
		type: null
	}), l = !1, u = 0, d = [];
	for (let n = 0; n < e.length; ++n) {
		let i = e[n], a = null;
		if (O(i)) i.spaceBefore && d.push(""), Br(t, d, i.commentBefore, !1), i.comment && (a = i.comment);
		else if (T(i)) {
			let e = O(i.key) ? i.key : null;
			e && (e.spaceBefore && d.push(""), Br(t, d, e.commentBefore, !1), e.comment && (l = !0));
			let n = O(i.value) ? i.value : null;
			n ? (n.comment && (a = n.comment), n.commentBefore && (l = !0)) : i.value == null && e?.comment && (a = e.comment);
		}
		a && (l = !0);
		let o = wr(i, c, () => a = null);
		l ||= d.length > u || o.includes("\n"), n < e.length - 1 ? o += "," : t.options.trailingComma && (t.options.lineWidth > 0 && (l ||= d.reduce((e, t) => e + t.length + 2, 2) + (o.length + 2) > t.options.lineWidth), l && (o += ",")), a && (o += ar(o, r, s(a))), d.push(o), u = d.length;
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
function Br({ indent: e, options: { commentString: t } }, n, r, i) {
	if (r && i && (r = r.replace(/^\n+/, "")), r) {
		let i = ir(t(r), e);
		n.push(i.trimStart());
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/YAMLMap.js
function Vr(e, t) {
	let n = E(t) ? t.value : t;
	for (let r of e) if (T(r) && (r.key === t || r.key === n || E(r.key) && r.key.value === n)) return r;
}
var Hr = class extends nr {
	static get tagName() {
		return "tag:yaml.org,2002:map";
	}
	constructor(e) {
		super(bn, e), this.items = [];
	}
	static from(e, t, n) {
		let { keepUndefined: r, replacer: i } = n, a = new this(e), o = (e, o) => {
			if (typeof i == "function") o = i.call(t, e, o);
			else if (Array.isArray(i) && !i.includes(e)) return;
			(o !== void 0 || r) && a.items.push(Fr(e, o, n));
		};
		if (t instanceof Map) for (let [e, n] of t) o(e, n);
		else if (t && typeof t == "object") for (let e of Object.keys(t)) o(e, t[e]);
		return typeof e.sortMapEntries == "function" && a.items.sort(e.sortMapEntries), a;
	}
	add(e, t) {
		let n;
		n = T(e) ? e : !e || typeof e != "object" || !("key" in e) ? new Ir(e, e?.value) : new Ir(e.key, e.value);
		let r = Vr(this.items, n.key), i = this.schema?.sortMapEntries;
		if (r) {
			if (!t) throw Error(`Key ${n.key} already set`);
			E(r.value) && Xn(n.value) ? r.value.value = n.value : r.value = n.value;
		} else if (i) {
			let e = this.items.findIndex((e) => i(n, e) < 0);
			e === -1 ? this.items.push(n) : this.items.splice(e, 0, n);
		} else this.items.push(n);
	}
	delete(e) {
		let t = Vr(this.items, e);
		return t ? this.items.splice(this.items.indexOf(t), 1).length > 0 : !1;
	}
	get(e, t) {
		let n = Vr(this.items, e)?.value;
		return (!t && E(n) ? n.value : n) ?? void 0;
	}
	has(e) {
		return !!Vr(this.items, e);
	}
	set(e, t) {
		this.add(new Ir(e, t), !0);
	}
	toJSON(e, t, n) {
		let r = n ? new n() : t?.mapAsMap ? /* @__PURE__ */ new Map() : {};
		t?.onCreate && t.onCreate(r);
		for (let e of this.items) Nr(t, r, e);
		return r;
	}
	toString(e, t, n) {
		if (!e) return JSON.stringify(this);
		for (let e of this.items) if (!T(e)) throw Error(`Map items must all be pairs; found ${JSON.stringify(e)} instead`);
		return !e.allNullValues && this.hasAllNullValues(!1) && (e = Object.assign({}, e, { allNullValues: !0 })), Lr(this, e, {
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
}, Ur = {
	collection: "map",
	default: !0,
	nodeClass: Hr,
	tag: "tag:yaml.org,2002:map",
	resolve(e, t) {
		return Dn(e) || t("Expected a mapping for this tag"), e;
	},
	createNode: (e, t, n) => Hr.from(e, t, n)
}, Wr = class extends nr {
	static get tagName() {
		return "tag:yaml.org,2002:seq";
	}
	constructor(e) {
		super(Cn, e), this.items = [];
	}
	add(e) {
		this.items.push(e);
	}
	delete(e) {
		let t = Gr(e);
		return typeof t == "number" && this.items.splice(t, 1).length > 0;
	}
	get(e, t) {
		let n = Gr(e);
		if (typeof n != "number") return;
		let r = this.items[n];
		return !t && E(r) ? r.value : r;
	}
	has(e) {
		let t = Gr(e);
		return typeof t == "number" && t < this.items.length;
	}
	set(e, t) {
		let n = Gr(e);
		if (typeof n != "number") throw Error(`Expected a valid index, not ${e}.`);
		let r = this.items[n];
		E(r) && Xn(t) ? r.value = t : this.items[n] = t;
	}
	toJSON(e, t) {
		let n = [];
		t?.onCreate && t.onCreate(n);
		let r = 0;
		for (let e of this.items) n.push(Kn(e, String(r++), t));
		return n;
	}
	toString(e, t, n) {
		return e ? Lr(this, e, {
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
				i.items.push($n(a, void 0, n));
			}
		}
		return i;
	}
};
function Gr(e) {
	let t = E(e) ? e.value : e;
	return t && typeof t == "string" && (t = Number(t)), typeof t == "number" && Number.isInteger(t) && t >= 0 ? t : null;
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/common/seq.js
var Kr = {
	collection: "seq",
	default: !0,
	nodeClass: Wr,
	tag: "tag:yaml.org,2002:seq",
	resolve(e, t) {
		return On(e) || t("Expected a sequence for this tag"), e;
	},
	createNode: (e, t, n) => Wr.from(e, t, n)
}, qr = {
	identify: (e) => typeof e == "string",
	default: !0,
	tag: "tag:yaml.org,2002:str",
	resolve: (e) => e,
	stringify(e, t, n, r) {
		return t = Object.assign({ actualString: !0 }, t), br(e, t, n, r);
	}
}, Jr = {
	identify: (e) => e == null,
	createNode: () => new k(null),
	default: !0,
	tag: "tag:yaml.org,2002:null",
	test: /^(?:~|[Nn]ull|NULL)?$/,
	resolve: () => new k(null),
	stringify: ({ source: e }, t) => typeof e == "string" && Jr.test.test(e) ? e : t.options.nullStr
}, Yr = {
	identify: (e) => typeof e == "boolean",
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
	resolve: (e) => new k(e[0] === "t" || e[0] === "T"),
	stringify({ source: e, value: t }, n) {
		return e && Yr.test.test(e) && t === (e[0] === "t" || e[0] === "T") ? e : t ? n.options.trueStr : n.options.falseStr;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function Xr({ format: e, minFractionDigits: t, tag: n, value: r }) {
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
var Zr = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (e) => e.slice(-3).toLowerCase() === "nan" ? NaN : e[0] === "-" ? -Infinity : Infinity,
	stringify: Xr
}, Qr = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
	resolve: (e) => parseFloat(e),
	stringify(e) {
		let t = Number(e.value);
		return isFinite(t) ? t.toExponential() : Xr(e);
	}
}, $r = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
	resolve(e) {
		let t = new k(parseFloat(e)), n = e.indexOf(".");
		return n !== -1 && e[e.length - 1] === "0" && (t.minFractionDigits = e.length - n - 1), t;
	},
	stringify: Xr
}, ei = (e) => typeof e == "bigint" || Number.isInteger(e), ti = (e, t, n, { intAsBigInt: r }) => r ? BigInt(e) : parseInt(e.substring(t), n);
function ni(e, t, n) {
	let { value: r } = e;
	return ei(r) && r >= 0 ? n + r.toString(t) : Xr(e);
}
var ri = {
	identify: (e) => ei(e) && e >= 0,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^0o[0-7]+$/,
	resolve: (e, t, n) => ti(e, 2, 8, n),
	stringify: (e) => ni(e, 8, "0o")
}, ii = {
	identify: ei,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9]+$/,
	resolve: (e, t, n) => ti(e, 0, 10, n),
	stringify: Xr
}, ai = {
	identify: (e) => ei(e) && e >= 0,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^0x[0-9a-fA-F]+$/,
	resolve: (e, t, n) => ti(e, 2, 16, n),
	stringify: (e) => ni(e, 16, "0x")
}, oi = [
	Ur,
	Kr,
	qr,
	Jr,
	Yr,
	ri,
	ii,
	ai,
	Zr,
	Qr,
	$r
];
//#endregion
//#region node_modules/yaml/browser/dist/schema/json/schema.js
function si(e) {
	return typeof e == "bigint" || Number.isInteger(e);
}
var ci = ({ value: e }) => JSON.stringify(e), li = [
	{
		identify: (e) => typeof e == "string",
		default: !0,
		tag: "tag:yaml.org,2002:str",
		resolve: (e) => e,
		stringify: ci
	},
	{
		identify: (e) => e == null,
		createNode: () => new k(null),
		default: !0,
		tag: "tag:yaml.org,2002:null",
		test: /^null$/,
		resolve: () => null,
		stringify: ci
	},
	{
		identify: (e) => typeof e == "boolean",
		default: !0,
		tag: "tag:yaml.org,2002:bool",
		test: /^true$|^false$/,
		resolve: (e) => e === "true",
		stringify: ci
	},
	{
		identify: si,
		default: !0,
		tag: "tag:yaml.org,2002:int",
		test: /^-?(?:0|[1-9][0-9]*)$/,
		resolve: (e, t, { intAsBigInt: n }) => n ? BigInt(e) : parseInt(e, 10),
		stringify: ({ value: e }) => si(e) ? e.toString() : JSON.stringify(e)
	},
	{
		identify: (e) => typeof e == "number",
		default: !0,
		tag: "tag:yaml.org,2002:float",
		test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
		resolve: (e) => parseFloat(e),
		stringify: ci
	}
], ui = [Ur, Kr].concat(li, {
	default: !0,
	tag: "",
	test: /^/,
	resolve(e, t) {
		return t(`Unresolved plain scalar ${JSON.stringify(e)}`), e;
	}
}), di = {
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
		return br({
			comment: e,
			type: t,
			value: s
		}, r, i, a);
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function fi(e, t) {
	if (On(e)) for (let n = 0; n < e.items.length; ++n) {
		let r = e.items[n];
		if (!T(r)) {
			if (Dn(r)) {
				r.items.length > 1 && t("Each pair must have its own sequence indicator");
				let e = r.items[0] || new Ir(new k(null));
				if (r.commentBefore && (e.key.commentBefore = e.key.commentBefore ? `${r.commentBefore}\n${e.key.commentBefore}` : r.commentBefore), r.comment) {
					let t = e.value ?? e.key;
					t.comment = t.comment ? `${r.comment}\n${t.comment}` : r.comment;
				}
				r = e;
			}
			e.items[n] = T(r) ? r : new Ir(r);
		}
	}
	else t("Expected a sequence for this tag");
	return e;
}
function pi(e, t, n) {
	let { replacer: r } = n, i = new Wr(e);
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
		i.items.push(Fr(o, s, n));
	}
	return i;
}
var mi = {
	collection: "seq",
	default: !1,
	tag: "tag:yaml.org,2002:pairs",
	resolve: fi,
	createNode: pi
}, hi = class e extends Wr {
	constructor() {
		super(), this.add = Hr.prototype.add.bind(this), this.delete = Hr.prototype.delete.bind(this), this.get = Hr.prototype.get.bind(this), this.has = Hr.prototype.has.bind(this), this.set = Hr.prototype.set.bind(this), this.tag = e.tag;
	}
	toJSON(e, t) {
		if (!t) return super.toJSON(e);
		let n = /* @__PURE__ */ new Map();
		t?.onCreate && t.onCreate(n);
		for (let e of this.items) {
			let r, i;
			if (T(e) ? (r = Kn(e.key, "", t), i = Kn(e.value, r, t)) : r = Kn(e, "", t), n.has(r)) throw Error("Ordered maps must not include duplicate keys");
			n.set(r, i);
		}
		return n;
	}
	static from(e, t, n) {
		let r = pi(e, t, n), i = new this();
		return i.items = r.items, i;
	}
};
hi.tag = "tag:yaml.org,2002:omap";
var gi = {
	collection: "seq",
	identify: (e) => e instanceof Map,
	nodeClass: hi,
	default: !1,
	tag: "tag:yaml.org,2002:omap",
	resolve(e, t) {
		let n = fi(e, t), r = [];
		for (let { key: e } of n.items) E(e) && (r.includes(e.value) ? t(`Ordered maps must not include duplicate keys: ${e.value}`) : r.push(e.value));
		return Object.assign(new hi(), n);
	},
	createNode: (e, t, n) => hi.from(e, t, n)
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function _i({ value: e, source: t }, n) {
	return t && (e ? vi : yi).test.test(t) ? t : e ? n.options.trueStr : n.options.falseStr;
}
var vi = {
	identify: (e) => e === !0,
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
	resolve: () => new k(!0),
	stringify: _i
}, yi = {
	identify: (e) => e === !1,
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
	resolve: () => new k(!1),
	stringify: _i
}, bi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (e) => e.slice(-3).toLowerCase() === "nan" ? NaN : e[0] === "-" ? -Infinity : Infinity,
	stringify: Xr
}, xi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
	resolve: (e) => parseFloat(e.replace(/_/g, "")),
	stringify(e) {
		let t = Number(e.value);
		return isFinite(t) ? t.toExponential() : Xr(e);
	}
}, Si = {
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
	stringify: Xr
}, Ci = (e) => typeof e == "bigint" || Number.isInteger(e);
function wi(e, t, n, { intAsBigInt: r }) {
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
function Ti(e, t, n) {
	let { value: r } = e;
	if (Ci(r)) {
		let e = r.toString(t);
		return r < 0 ? "-" + n + e.substr(1) : n + e;
	}
	return Xr(e);
}
var Ei = {
	identify: Ci,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "BIN",
	test: /^[-+]?0b[0-1_]+$/,
	resolve: (e, t, n) => wi(e, 2, 2, n),
	stringify: (e) => Ti(e, 2, "0b")
}, Di = {
	identify: Ci,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^[-+]?0[0-7_]+$/,
	resolve: (e, t, n) => wi(e, 1, 8, n),
	stringify: (e) => Ti(e, 8, "0")
}, Oi = {
	identify: Ci,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9][0-9_]*$/,
	resolve: (e, t, n) => wi(e, 0, 10, n),
	stringify: Xr
}, ki = {
	identify: Ci,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^[-+]?0x[0-9a-fA-F_]+$/,
	resolve: (e, t, n) => wi(e, 2, 16, n),
	stringify: (e) => Ti(e, 16, "0x")
}, Ai = class e extends Hr {
	constructor(t) {
		super(t), this.tag = e.tag;
	}
	add(e) {
		let t;
		t = T(e) ? e : e && typeof e == "object" && "key" in e && "value" in e && e.value === null ? new Ir(e.key, null) : new Ir(e, null), Vr(this.items, t.key) || this.items.push(t);
	}
	get(e, t) {
		let n = Vr(this.items, e);
		return !t && T(n) ? E(n.key) ? n.key.value : n.key : n;
	}
	set(e, t) {
		if (typeof t != "boolean") throw Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof t}`);
		let n = Vr(this.items, e);
		n && !t ? this.items.splice(this.items.indexOf(n), 1) : !n && t && this.items.push(new Ir(e));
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
		if (t && Symbol.iterator in Object(t)) for (let e of t) typeof r == "function" && (e = r.call(t, e, e)), i.items.push(Fr(e, null, n));
		return i;
	}
};
Ai.tag = "tag:yaml.org,2002:set";
var ji = {
	collection: "map",
	identify: (e) => e instanceof Set,
	nodeClass: Ai,
	default: !1,
	tag: "tag:yaml.org,2002:set",
	createNode: (e, t, n) => Ai.from(e, t, n),
	resolve(e, t) {
		if (Dn(e)) {
			if (e.hasAllNullValues(!0)) return Object.assign(new Ai(), e);
			t("Set items must all have null values");
		} else t("Expected a mapping for this tag");
		return e;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function Mi(e, t) {
	let n = e[0], r = n === "-" || n === "+" ? e.substring(1) : e, i = (e) => t ? BigInt(e) : Number(e), a = r.replace(/_/g, "").split(":").reduce((e, t) => e * i(60) + i(t), i(0));
	return n === "-" ? i(-1) * a : a;
}
function Ni(e) {
	let { value: t } = e, n = (e) => e;
	if (typeof t == "bigint") n = (e) => BigInt(e);
	else if (isNaN(t) || !isFinite(t)) return Xr(e);
	let r = "";
	t < 0 && (r = "-", t *= n(-1));
	let i = n(60), a = [t % i];
	return t < 60 ? a.unshift(0) : (t = (t - a[0]) / i, a.unshift(t % i), t >= 60 && (t = (t - a[0]) / i, a.unshift(t))), r + a.map((e) => String(e).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var Pi = {
	identify: (e) => typeof e == "bigint" || Number.isInteger(e),
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
	resolve: (e, t, { intAsBigInt: n }) => Mi(e, n),
	stringify: Ni
}, Fi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
	resolve: (e) => Mi(e, !1),
	stringify: Ni
}, Ii = {
	identify: (e) => e instanceof Date,
	default: !0,
	tag: "tag:yaml.org,2002:timestamp",
	test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
	resolve(e) {
		let t = e.match(Ii.test);
		if (!t) throw Error("!!timestamp expects a date, starting with yyyy-mm-dd");
		let [, n, r, i, a, o, s] = t.map(Number), c = t[7] ? Number((t[7] + "00").substr(1, 3)) : 0, l = Date.UTC(n, r - 1, i, a || 0, o || 0, s || 0, c), u = t[8];
		if (u && u !== "Z") {
			let e = Mi(u, !1);
			Math.abs(e) < 30 && (e *= 60), l -= 6e4 * e;
		}
		return new Date(l);
	},
	stringify: ({ value: e }) => e?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
}, Li = [
	Ur,
	Kr,
	qr,
	Jr,
	vi,
	yi,
	Ei,
	Di,
	Oi,
	ki,
	bi,
	xi,
	Si,
	di,
	Or,
	gi,
	mi,
	ji,
	Pi,
	Fi,
	Ii
], Ri = /* @__PURE__ */ new Map([
	["core", oi],
	["failsafe", [
		Ur,
		Kr,
		qr
	]],
	["json", ui],
	["yaml11", Li],
	["yaml-1.1", Li]
]), zi = {
	binary: di,
	bool: Yr,
	float: $r,
	floatExp: Qr,
	floatNaN: Zr,
	floatTime: Fi,
	int: ii,
	intHex: ai,
	intOct: ri,
	intTime: Pi,
	map: Ur,
	merge: Or,
	null: Jr,
	omap: gi,
	pairs: mi,
	seq: Kr,
	set: ji,
	timestamp: Ii
}, Bi = {
	"tag:yaml.org,2002:binary": di,
	"tag:yaml.org,2002:merge": Or,
	"tag:yaml.org,2002:omap": gi,
	"tag:yaml.org,2002:pairs": mi,
	"tag:yaml.org,2002:set": ji,
	"tag:yaml.org,2002:timestamp": Ii
};
function Vi(e, t, n) {
	let r = Ri.get(t);
	if (r && !e) return n && !r.includes(Or) ? r.concat(Or) : r.slice();
	let i = r;
	if (!i) {
		if (Array.isArray(e)) i = [];
		else {
			let e = Array.from(Ri.keys()).filter((e) => e !== "yaml11").map((e) => JSON.stringify(e)).join(", ");
			throw Error(`Unknown schema "${t}"; use one of ${e} or define customTags array`);
		}
	}
	if (Array.isArray(e)) for (let t of e) i = i.concat(t);
	else typeof e == "function" && (i = e(i.slice()));
	return n && (i = i.concat(Or)), i.reduce((e, t) => {
		let n = typeof t == "string" ? zi[t] : t;
		if (!n) {
			let e = JSON.stringify(t), n = Object.keys(zi).map((e) => JSON.stringify(e)).join(", ");
			throw Error(`Unknown custom tag ${e}; use one of ${n}`);
		}
		return e.includes(n) || e.push(n), e;
	}, []);
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/Schema.js
var Hi = (e, t) => e.key < t.key ? -1 : +(e.key > t.key), Ui = class e {
	constructor({ compat: e, customTags: t, merge: n, resolveKnownTags: r, schema: i, sortMapEntries: a, toStringDefaults: o }) {
		this.compat = Array.isArray(e) ? Vi(e, "compat") : e ? Vi(null, e) : null, this.name = typeof i == "string" && i || "core", this.knownTags = r ? Bi : {}, this.tags = Vi(t, this.name, n), this.toStringOptions = o ?? null, Object.defineProperty(this, bn, { value: Ur }), Object.defineProperty(this, Sn, { value: qr }), Object.defineProperty(this, Cn, { value: Kr }), this.sortMapEntries = typeof a == "function" ? a : a === !0 ? Hi : null;
	}
	clone() {
		let t = Object.create(e.prototype, Object.getOwnPropertyDescriptors(this));
		return t.tags = this.tags.slice(), t;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function Wi(e, t) {
	let n = [], r = t.directives === !0;
	if (t.directives !== !1 && e.directives) {
		let t = e.directives.toString(e);
		t ? (n.push(t), r = !0) : e.directives.docStart && (r = !0);
	}
	r && n.push("---");
	let i = xr(e, t), { commentString: a } = i.options;
	if (e.commentBefore) {
		n.length !== 1 && n.unshift("");
		let t = a(e.commentBefore);
		n.unshift(ir(t, ""));
	}
	let o = !1, s = null;
	if (e.contents) {
		if (O(e.contents)) {
			if (e.contents.spaceBefore && r && n.push(""), e.contents.commentBefore) {
				let t = a(e.contents.commentBefore);
				n.push(ir(t, ""));
			}
			i.forceBlockIndent = !!e.comment, s = e.contents.comment;
		}
		let t = s ? void 0 : () => o = !0, c = wr(e.contents, i, () => s = null, t);
		s && (c += ar(c, "", a(s))), (c[0] === "|" || c[0] === ">") && n[n.length - 1] === "---" ? n[n.length - 1] = `--- ${c}` : n.push(c);
	} else n.push(wr(e.contents, i));
	if (e.directives?.docEnd) {
		if (e.comment) {
			let t = a(e.comment);
			t.includes("\n") ? (n.push("..."), n.push(ir(t, ""))) : n.push(`... ${t}`);
		} else n.push("...");
	} else {
		let t = e.comment;
		t && o && (t = t.replace(/^\n+/, "")), t && ((!o || s) && n[n.length - 1] !== "" && n.push(""), n.push(ir(a(t), "")));
	}
	return n.join("\n") + "\n";
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/Document.js
var Gi = class e {
	constructor(e, t, n) {
		this.commentBefore = null, this.comment = null, this.errors = [], this.warnings = [], Object.defineProperty(this, wn, { value: yn });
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
		n?._directives ? (this.directives = n._directives.atDocument(), this.directives.yaml.explicit && (a = this.directives.yaml.version)) : this.directives = new Bn({ version: a }), this.setSchema(a, n), this.contents = e === void 0 ? null : this.createNode(e, r, n);
	}
	clone() {
		let t = Object.create(e.prototype, { [wn]: { value: yn } });
		return t.commentBefore = this.commentBefore, t.comment = this.comment, t.errors = this.errors.slice(), t.warnings = this.warnings.slice(), t.options = Object.assign({}, this.options), this.directives && (t.directives = this.directives.clone()), t.schema = this.schema.clone(), t.contents = O(this.contents) ? this.contents.clone(t.schema) : this.contents, this.range && (t.range = this.range.slice()), t;
	}
	add(e) {
		Ki(this.contents) && this.contents.add(e);
	}
	addIn(e, t) {
		Ki(this.contents) && this.contents.addIn(e, t);
	}
	createAlias(e, t) {
		if (!e.anchor) {
			let n = Hn(this);
			e.anchor = !t || n.has(t) ? Un(t || "a", n) : t;
		}
		return new Jn(e.anchor);
	}
	createNode(e, t, n) {
		let r;
		if (typeof t == "function") e = t.call({ "": e }, "", e), r = t;
		else if (Array.isArray(t)) {
			let e = t.filter((e) => typeof e == "number" || e instanceof String || e instanceof Number).map(String);
			e.length > 0 && (t = t.concat(e)), r = t;
		} else n === void 0 && t && (n = t, t = void 0);
		let { aliasDuplicateObjects: i, anchorPrefix: a, flow: o, keepUndefined: s, onTagObj: c, tag: l } = n ?? {}, { onAnchor: u, setAnchors: d, sourceObjects: f } = Wn(this, a || "a"), p = {
			aliasDuplicateObjects: i ?? !0,
			keepUndefined: s ?? !1,
			onAnchor: u,
			onTagObj: c,
			replacer: r,
			schema: this.schema,
			sourceObjects: f
		}, m = $n(e, l, p);
		return o && D(m) && (m.flow = !0), d(), m;
	}
	createPair(e, t, n = {}) {
		return new Ir(this.createNode(e, null, n), this.createNode(t, null, n));
	}
	delete(e) {
		return Ki(this.contents) ? this.contents.delete(e) : !1;
	}
	deleteIn(e) {
		return tr(e) ? this.contents != null && (this.contents = null, !0) : Ki(this.contents) ? this.contents.deleteIn(e) : !1;
	}
	get(e, t) {
		return D(this.contents) ? this.contents.get(e, t) : void 0;
	}
	getIn(e, t) {
		return tr(e) ? !t && E(this.contents) ? this.contents.value : this.contents : D(this.contents) ? this.contents.getIn(e, t) : void 0;
	}
	has(e) {
		return D(this.contents) ? this.contents.has(e) : !1;
	}
	hasIn(e) {
		return tr(e) ? this.contents !== void 0 : D(this.contents) ? this.contents.hasIn(e) : !1;
	}
	set(e, t) {
		this.contents == null ? this.contents = er(this.schema, [e], t) : Ki(this.contents) && this.contents.set(e, t);
	}
	setIn(e, t) {
		tr(e) ? this.contents = t : this.contents == null ? this.contents = er(this.schema, Array.from(e), t) : Ki(this.contents) && this.contents.setIn(e, t);
	}
	setSchema(e, t = {}) {
		typeof e == "number" && (e = String(e));
		let n;
		switch (e) {
			case "1.1":
				this.directives ? this.directives.yaml.version = "1.1" : this.directives = new Bn({ version: "1.1" }), n = {
					resolveKnownTags: !1,
					schema: "yaml-1.1"
				};
				break;
			case "1.2":
			case "next":
				this.directives ? this.directives.yaml.version = e : this.directives = new Bn({ version: e }), n = {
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
		else if (n) this.schema = new Ui(Object.assign(n, t));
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
		}, s = Kn(this.contents, t ?? "", o);
		if (typeof i == "function") for (let { count: e, res: t } of o.anchors.values()) i(t, e);
		return typeof a == "function" ? Gn(a, { "": s }, "", s) : s;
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
		return Wi(this, e);
	}
};
function Ki(e) {
	if (D(e)) return !0;
	throw Error("Expected a YAML collection as document contents");
}
//#endregion
//#region node_modules/yaml/browser/dist/errors.js
var qi = class extends Error {
	constructor(e, t, n, r) {
		super(), this.name = e, this.code = n, this.message = r, this.pos = t;
	}
}, Ji = class extends qi {
	constructor(e, t, n) {
		super("YAMLParseError", e, t, n);
	}
}, Yi = class extends qi {
	constructor(e, t, n) {
		super("YAMLWarning", e, t, n);
	}
}, Xi = (e, t) => (n) => {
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
function Zi(e, { flow: t, indicator: n, next: r, offset: i, onError: a, parentIndent: o, startOnNewline: s }) {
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
function Qi(e) {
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
				if (Qi(t.key) || Qi(t.value)) return !0;
			}
			return !1;
		default: return !0;
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function $i(e, t, n) {
	if (t?.type === "flow-collection") {
		let r = t.end[0];
		r.indent === e && (r.source === "]" || r.source === "}") && Qi(t) && n(r, "BAD_INDENT", "Flow end indicator should be more indented than parent", !0);
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-map-includes.js
function ea(e, t, n) {
	let { uniqueKeys: r } = e.options;
	if (r === !1) return !1;
	let i = typeof r == "function" ? r : (e, t) => e === t || E(e) && E(t) && e.value === t.value;
	return t.some((e) => i(e.key, n));
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-map.js
var ta = "All mapping items must start at the same column";
function na({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = new ((a?.nodeClass) ?? Hr)(n.schema);
	n.atRoot &&= !1;
	let s = r.offset, c = null;
	for (let a of r.items) {
		let { start: l, key: u, sep: d, value: f } = a, p = Zi(l, {
			indicator: "explicit-key-ind",
			next: u ?? d?.[0],
			offset: s,
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !0
		}), m = !p.found;
		if (m) {
			if (u && (u.type === "block-seq" ? i(s, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key") : "indent" in u && u.indent !== r.indent && i(s, "BAD_INDENT", ta)), !p.anchor && !p.tag && !d) {
				c = p.end, p.comment && (o.comment ? o.comment += "\n" + p.comment : o.comment = p.comment);
				continue;
			}
			(p.newlineAfterProp || Qi(u)) && i(u ?? l[l.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
		} else p.found?.indent !== r.indent && i(s, "BAD_INDENT", ta);
		n.atKey = !0;
		let h = p.end, g = u ? e(n, u, p, i) : t(n, h, l, null, p, i);
		n.schema.compat && $i(r.indent, u, i), n.atKey = !1, ea(n, o.items, g) && i(h, "DUPLICATE_KEY", "Map keys must be unique");
		let _ = Zi(d ?? [], {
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
			n.schema.compat && $i(r.indent, f, i), s = c.range[2];
			let l = new Ir(g, c);
			n.options.keepSourceTokens && (l.srcToken = a), o.items.push(l);
		} else {
			m && i(g.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values"), _.comment && (g.comment ? g.comment += "\n" + _.comment : g.comment = _.comment);
			let e = new Ir(g);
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
function ra({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = new ((a?.nodeClass) ?? Wr)(n.schema);
	n.atRoot &&= !1, n.atKey &&= !1;
	let s = r.offset, c = null;
	for (let { start: a, value: l } of r.items) {
		let u = Zi(a, {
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
		n.schema.compat && $i(r.indent, l, i), s = d.range[2], o.items.push(d);
	}
	return o.range = [
		r.offset,
		s,
		c ?? s
	], o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-end.js
function ia(e, t, n, r) {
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
var aa = "Block collections are not allowed within flow collections", oa = (e) => e && (e.type === "block-map" || e.type === "block-seq");
function sa({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = r.start.source === "{", s = o ? "flow map" : "flow sequence", c = new ((a?.nodeClass) ?? (o ? Hr : Wr))(n.schema);
	c.flow = !0;
	let l = n.atRoot;
	l && (n.atRoot = !1), n.atKey &&= !1;
	let u = r.offset + r.start.source.length;
	for (let a = 0; a < r.items.length; ++a) {
		let l = r.items[a], { start: d, key: f, sep: p, value: m } = l, h = Zi(d, {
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
			!o && n.options.strict && Qi(f) && i(f, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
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
			c.items.push(r), u = r.range[2], oa(m) && i(r.range, "BLOCK_IN_FLOW", aa);
		} else {
			n.atKey = !0;
			let a = h.end, g = f ? e(n, f, h, i) : t(n, a, d, null, h, i);
			oa(f) && i(g.range, "BLOCK_IN_FLOW", aa), n.atKey = !1;
			let _ = Zi(p ?? [], {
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
			v ? oa(m) && i(v.range, "BLOCK_IN_FLOW", aa) : _.comment && (g.comment ? g.comment += "\n" + _.comment : g.comment = _.comment);
			let y = new Ir(g, v);
			if (n.options.keepSourceTokens && (y.srcToken = l), o) {
				let e = c;
				ea(n, e.items, g) && i(a, "DUPLICATE_KEY", "Map keys must be unique"), e.items.push(y);
			} else {
				let e = new Hr(n.schema);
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
		let e = ia(p, m, n.options.strict, i);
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
function ca(e, t, n, r, i, a) {
	let o = n.type === "block-map" ? na(e, t, n, r, a) : n.type === "block-seq" ? ra(e, t, n, r, a) : sa(e, t, n, r, a), s = o.constructor;
	return i === "!" || i === s.tagName ? (o.tag = s.tagName, o) : (i && (o.tag = i), o);
}
function la(e, t, n, r, i) {
	let a = r.tag, o = a ? t.directives.tagName(a.source, (e) => i(a, "TAG_RESOLVE_FAILED", e)) : null;
	if (n.type === "block-seq") {
		let { anchor: e, newlineAfterProp: t } = r, n = e && a ? e.offset > a.offset ? e : a : e ?? a;
		n && (!t || t.offset < n.offset) && i(n, "MISSING_CHAR", "Missing newline after block sequence props");
	}
	let s = n.type === "block-map" ? "map" : n.type === "block-seq" ? "seq" : n.start.source === "{" ? "map" : "seq";
	if (!a || !o || o === "!" || o === Hr.tagName && s === "map" || o === Wr.tagName && s === "seq") return ca(e, t, n, i, o);
	let c = t.schema.tags.find((e) => e.tag === o && e.collection === s);
	if (!c) {
		let r = t.schema.knownTags[o];
		if (r?.collection === s) t.schema.tags.push(Object.assign({}, r, { default: !1 })), c = r;
		else return r ? i(a, "BAD_COLLECTION_TYPE", `${r.tag} used for ${s} collection, but expects ${r.collection ?? "scalar"}`, !0) : i(a, "TAG_RESOLVE_FAILED", `Unresolved tag: ${o}`, !0), ca(e, t, n, i, o);
	}
	let l = ca(e, t, n, i, o, c), u = c.resolve?.(l, (e) => i(a, "TAG_RESOLVE_FAILED", e), t.options) ?? l, d = O(u) ? u : new k(u);
	return d.range = l.range, d.tag = o, c?.format && (d.format = c.format), d;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function ua(e, t, n) {
	let r = t.offset, i = da(t, e.options.strict, n);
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
	let a = i.mode === ">" ? k.BLOCK_FOLDED : k.BLOCK_LITERAL, o = t.source ? fa(t.source) : [], s = o.length;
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
function da({ offset: e, props: t }, n, r) {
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
function fa(e) {
	let t = e.split(/\n( *)/), n = t[0], r = n.match(/^( *)/), i = [r?.[1] ? [r[1], n.slice(r[1].length)] : ["", n]];
	for (let e = 1; e < t.length; e += 2) i.push([t[e], t[e + 1]]);
	return i;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function pa(e, t, n) {
	let { offset: r, type: i, source: a, end: o } = e, s, c, l = (e, t, i) => n(r + e, t, i);
	switch (i) {
		case "scalar":
			s = k.PLAIN, c = ma(a, l);
			break;
		case "single-quoted-scalar":
			s = k.QUOTE_SINGLE, c = ha(a, l);
			break;
		case "double-quoted-scalar":
			s = k.QUOTE_DOUBLE, c = _a(a, l);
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
	let u = r + a.length, d = ia(o, u, t, n);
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
function ma(e, t) {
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
	return n && t(0, "BAD_SCALAR_START", `Plain value cannot start with ${n}`), ga(e);
}
function ha(e, t) {
	return (e[e.length - 1] !== "'" || e.length === 1) && t(e.length, "MISSING_CHAR", "Missing closing 'quote"), ga(e.slice(1, -1)).replace(/''/g, "'");
}
function ga(e) {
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
function _a(e, t) {
	let n = "";
	for (let r = 1; r < e.length - 1; ++r) {
		let i = e[r];
		if (i !== "\r" || e[r + 1] !== "\n") {
			if (i === "\n") {
				let { fold: t, offset: i } = va(e, r);
				n += t, r = i;
			} else if (i === "\\") {
				let i = e[++r], a = ya[i];
				if (a) n += a;
				else if (i === "\n") for (i = e[r + 1]; i === " " || i === "	";) i = e[++r + 1];
				else if (i === "\r" && e[r + 1] === "\n") for (i = e[++r + 1]; i === " " || i === "	";) i = e[++r + 1];
				else if (i === "x" || i === "u" || i === "U") {
					let a = i === "x" ? 2 : i === "u" ? 4 : 8;
					n += ba(e, r + 1, a, t), r += a;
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
function va(e, t) {
	let n = "", r = e[t + 1];
	for (; (r === " " || r === "	" || r === "\n" || r === "\r") && (r !== "\r" || e[t + 2] === "\n");) r === "\n" && (n += "\n"), t += 1, r = e[t + 1];
	return n ||= " ", {
		fold: n,
		offset: t
	};
}
var ya = {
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
function ba(e, t, n, r) {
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
function xa(e, t, n, r) {
	let { value: i, type: a, comment: o, range: s } = t.type === "block-scalar" ? ua(e, t, r) : pa(t, e.options.strict, r), c = n ? e.directives.tagName(n.source, (e) => r(n, "TAG_RESOLVE_FAILED", e)) : null, l;
	l = e.options.stringKeys && e.atKey ? e.schema[Sn] : c ? Sa(e.schema, i, c, n, r) : t.type === "scalar" ? Ca(e, i, t, r) : e.schema[Sn];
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
function Sa(e, t, n, r, i) {
	if (n === "!") return e[Sn];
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
	})), o) : (i(r, "TAG_RESOLVE_FAILED", `Unresolved tag: ${n}`, n !== "tag:yaml.org,2002:str"), e[Sn]);
}
function Ca({ atKey: e, directives: t, schema: n }, r, i, a) {
	let o = n.tags.find((t) => (t.default === !0 || e && t.default === "key") && t.test?.test(r)) || n[Sn];
	if (n.compat) {
		let e = n.compat.find((e) => e.default && e.test?.test(r)) ?? n[Sn];
		o.tag !== e.tag && a(i, "TAG_RESOLVE_FAILED", `Value may be parsed as either ${t.tagString(o.tag)} or ${t.tagString(e.tag)}`, !0);
	}
	return o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function wa(e, t, n) {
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
var Ta = {
	composeNode: Ea,
	composeEmptyNode: Da
};
function Ea(e, t, n, r) {
	let i = e.atKey, { spaceBefore: a, comment: o, anchor: s, tag: c } = n, l, u = !0;
	switch (t.type) {
		case "alias":
			l = Oa(e, t, r), (s || c) && r(t, "ALIAS_PROPS", "An alias node must not specify any properties");
			break;
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "block-scalar":
			l = xa(e, t, c, r), s && (l.anchor = s.source.substring(1));
			break;
		case "block-map":
		case "block-seq":
		case "flow-collection":
			try {
				l = la(Ta, e, t, n, r), s && (l.anchor = s.source.substring(1));
			} catch (e) {
				r(t, "RESOURCE_EXHAUSTION", e instanceof Error ? e.message : String(e));
			}
			break;
		default: r(t, "UNEXPECTED_TOKEN", t.type === "error" ? t.message : `Unsupported token (type: ${t.type})`), u = !1;
	}
	return l ??= Da(e, t.offset, void 0, null, n, r), s && l.anchor === "" && r(s, "BAD_ALIAS", "Anchor cannot be an empty string"), i && e.options.stringKeys && (!E(l) || typeof l.value != "string" || l.tag && l.tag !== "tag:yaml.org,2002:str") && r(c ?? t, "NON_STRING_KEY", "With stringKeys, all keys must be strings"), a && (l.spaceBefore = !0), o && (t.type === "scalar" && t.source === "" ? l.comment = o : l.commentBefore = o), e.options.keepSourceTokens && u && (l.srcToken = t), l;
}
function Da(e, t, n, r, { spaceBefore: i, comment: a, anchor: o, tag: s, end: c }, l) {
	let u = xa(e, {
		type: "scalar",
		offset: wa(t, n, r),
		indent: -1,
		source: ""
	}, s, l);
	return o && (u.anchor = o.source.substring(1), u.anchor === "" && l(o, "BAD_ALIAS", "Anchor cannot be an empty string")), i && (u.spaceBefore = !0), a && (u.comment = a, u.range[2] = c), u;
}
function Oa({ options: e }, { offset: t, source: n, end: r }, i) {
	let a = new Jn(n.substring(1));
	a.source === "" && i(t, "BAD_ALIAS", "Alias cannot be an empty string"), a.source.endsWith(":") && i(t + n.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", !0);
	let o = t + n.length, s = ia(r, o, e.strict, i);
	return a.range = [
		t,
		o,
		s.offset
	], s.comment && (a.comment = s.comment), a;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-doc.js
function ka(e, t, { offset: n, start: r, value: i, end: a }, o) {
	let s = new Gi(void 0, Object.assign({ _directives: t }, e)), c = {
		atKey: !1,
		atRoot: !0,
		directives: s.directives,
		options: s.options,
		schema: s.schema
	}, l = Zi(r, {
		indicator: "doc-start",
		next: i ?? a?.[0],
		offset: n,
		onError: o,
		parentIndent: 0,
		startOnNewline: !0
	});
	l.found && (s.directives.docStart = !0, i && (i.type === "block-map" || i.type === "block-seq") && !l.hasNewline && o(l.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker")), s.contents = i ? Ea(c, i, l, o) : Da(c, l.end, r, null, l, o);
	let u = s.contents.range[2], d = ia(a, u, !1, o);
	return d.comment && (s.comment = d.comment), s.range = [
		n,
		u,
		d.offset
	], s;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/composer.js
function Aa(e) {
	if (typeof e == "number") return [e, e + 1];
	if (Array.isArray(e)) return e.length === 2 ? e : [e[0], e[1]];
	let { offset: t, source: n } = e;
	return [t, t + (typeof n == "string" ? n.length : 1)];
}
function ja(e) {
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
var Ma = class {
	constructor(e = {}) {
		this.doc = null, this.atDirectives = !1, this.prelude = [], this.errors = [], this.warnings = [], this.onError = (e, t, n, r) => {
			let i = Aa(e);
			r ? this.warnings.push(new Yi(i, t, n)) : this.errors.push(new Ji(i, t, n));
		}, this.directives = new Bn({ version: e.version || "1.2" }), this.options = e;
	}
	decorate(e, t) {
		let { comment: n, afterEmptyLine: r } = ja(this.prelude);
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
			comment: ja(this.prelude).comment,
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
					let i = Aa(e);
					i[0] += t, this.onError(i, "BAD_DIRECTIVE", n, r);
				}), this.prelude.push(e.source), this.atDirectives = !0;
				break;
			case "document": {
				let t = ka(this.options, this.directives, e, this.onError);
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
				let t = e.source ? `${e.message}: ${JSON.stringify(e.source)}` : e.message, n = new Ji(Aa(e), "UNEXPECTED_TOKEN", t);
				this.atDirectives || !this.doc ? this.errors.push(n) : this.doc.errors.push(n);
				break;
			}
			case "doc-end": {
				if (!this.doc) {
					this.errors.push(new Ji(Aa(e), "UNEXPECTED_TOKEN", "Unexpected doc-end without preceding document"));
					break;
				}
				this.doc.directives.docEnd = !0;
				let t = ia(e.end, e.offset + e.source.length, this.doc.options.strict, this.onError);
				if (this.decorate(this.doc, !0), t.comment) {
					let e = this.doc.comment;
					this.doc.comment = e ? `${e}\n${t.comment}` : t.comment;
				}
				this.doc.range[2] = t.offset;
				break;
			}
			default: this.errors.push(new Ji(Aa(e), "UNEXPECTED_TOKEN", `Unsupported token ${e.type}`));
		}
	}
	*end(e = !1, t = -1) {
		if (this.doc) this.decorate(this.doc, !0), yield this.doc, this.doc = null;
		else if (e) {
			let e = new Gi(void 0, Object.assign({ _directives: this.directives }, this.options));
			this.atDirectives && this.onError(t, "MISSING_CHAR", "Missing directives-end indicator line"), e.range = [
				0,
				t,
				t
			], this.decorate(e, !1), yield e;
		}
	}
}, Na = Symbol("break visit"), Pa = Symbol("skip children"), Fa = Symbol("remove item");
function Ia(e, t) {
	"type" in e && e.type === "document" && (e = {
		start: e.start,
		value: e.value
	}), La(Object.freeze([]), e, t);
}
Ia.BREAK = Na, Ia.SKIP = Pa, Ia.REMOVE = Fa, Ia.itemAtPath = (e, t) => {
	let n = e;
	for (let [e, r] of t) {
		let t = n?.[e];
		if (t && "items" in t) n = t.items[r];
		else return;
	}
	return n;
}, Ia.parentCollection = (e, t) => {
	let n = Ia.itemAtPath(e, t.slice(0, -1)), r = t[t.length - 1][0], i = n?.[r];
	if (i && "items" in i) return i;
	throw Error("Parent collection not found");
};
function La(e, t, n) {
	let r = n(t, e);
	if (typeof r == "symbol") return r;
	for (let i of ["key", "value"]) {
		let a = t[i];
		if (a && "items" in a) {
			for (let t = 0; t < a.items.length; ++t) {
				let r = La(Object.freeze(e.concat([[i, t]])), a.items[t], n);
				if (typeof r == "number") t = r - 1;
				else if (r === Na) return Na;
				else r === Fa && (a.items.splice(t, 1), --t);
			}
			typeof r == "function" && i === "key" && (r = r(t, e));
		}
	}
	return typeof r == "function" ? r(t, e) : r;
}
function Ra(e) {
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
function za(e) {
	switch (e) {
		case void 0:
		case " ":
		case "\n":
		case "\r":
		case "	": return !0;
		default: return !1;
	}
}
var Ba = /* @__PURE__ */ new Set("0123456789ABCDEFabcdef"), Va = /* @__PURE__ */ new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()"), Ha = /* @__PURE__ */ new Set(",[]{}"), Ua = /* @__PURE__ */ new Set(" ,[]{}\n\r	"), Wa = (e) => !e || Ua.has(e), Ga = class {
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
			if ((t === "---" || t === "...") && za(this.buffer[e + 3])) return -1;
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
			if ((e === "---" || e === "...") && za(this.charAt(3))) return yield* this.pushCount(3), this.indentValue = 0, this.indentNext = 0, e === "---" ? "doc" : "stream";
		}
		return this.indentValue = yield* this.pushSpaces(!1), this.indentNext > this.indentValue && !za(this.charAt(1)) && (this.indentNext = this.indentValue), yield* this.parseBlockStart();
	}
	*parseBlockStart() {
		let [e, t] = this.peek(2);
		if (!t && !this.atEnd) return this.setNext("block-start");
		if ((e === "-" || e === "?" || e === ":") && za(t)) {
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
			case "*": return yield* this.pushUntil(Wa), "doc";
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
		if ((n !== -1 && n < this.indentNext && r[0] !== "#" || n === 0 && (r.startsWith("---") || r.startsWith("...")) && za(r[3])) && (n !== this.indentNext - 1 || this.flowLevel !== 1 || r[0] !== "]" && r[0] !== "}")) return this.flowLevel = 0, yield "", yield* this.parseLineStart();
		let i = 0;
		for (; r[i] === ",";) i += yield* this.pushCount(1), i += yield* this.pushSpaces(!0), this.flowKey = !1;
		switch (i += yield* this.pushIndicators(), r[i]) {
			case void 0: return "flow";
			case "#": return yield* this.pushCount(r.length - i), "flow";
			case "{":
			case "[": return yield* this.pushCount(1), this.flowKey = !1, this.flowLevel += 1, "flow";
			case "}":
			case "]": return yield* this.pushCount(1), this.flowKey = !0, --this.flowLevel, this.flowLevel ? "flow" : "doc";
			case "*": return yield* this.pushUntil(Wa), "flow";
			case "\"":
			case "'": return this.flowKey = !0, yield* this.parseQuotedScalar();
			case ":": {
				let e = this.charAt(1);
				if (this.flowKey || za(e) || e === ",") return this.flowKey = !1, yield* this.pushCount(1), yield* this.pushSpaces(!0), "flow";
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
		return yield* this.pushUntil((e) => za(e) || e === "#");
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
			if (za(r) || e && Ha.has(r)) break;
			t = n;
		} else if (za(r)) {
			let i = this.buffer[n + 1];
			if (r === "\r" && (i === "\n" ? (n += 1, r = "\n", i = this.buffer[n + 1]) : t = n), i === "#" || e && Ha.has(i)) break;
			if (r === "\n") {
				let e = this.continueScalar(n + 1);
				if (e === -1) break;
				n = Math.max(n, e - 2);
			}
		} else {
			if (e && Ha.has(r)) break;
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
					e += yield* this.pushUntil(Wa), e += yield* this.pushSpaces(!0);
					continue loop;
				case "-":
				case "?":
				case ":": {
					let t = this.flowLevel > 0, n = this.charAt(1);
					if (za(n) || t && Ha.has(n)) {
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
			for (; !za(t) && t !== ">";) t = this.buffer[++e];
			return yield* this.pushToIndex(t === ">" ? e + 1 : e, !1);
		}
		{
			let e = this.pos + 1, t = this.buffer[e];
			for (; t;) if (Va.has(t)) t = this.buffer[++e];
			else if (t === "%" && Ba.has(this.buffer[e + 1]) && Ba.has(this.buffer[e + 2])) t = this.buffer[e += 3];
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
}, Ka = class {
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
function qa(e, t) {
	for (let n = 0; n < e.length; ++n) if (e[n].type === t) return !0;
	return !1;
}
function Ja(e) {
	for (let t = 0; t < e.length; ++t) switch (e[t].type) {
		case "space":
		case "comment":
		case "newline": break;
		default: return t;
	}
	return -1;
}
function Ya(e) {
	switch (e?.type) {
		case "alias":
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "flow-collection": return !0;
		default: return !1;
	}
}
function Xa(e) {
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
function Za(e) {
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
function Qa(e, t) {
	if (t.length < 1e5) Array.prototype.push.apply(e, t);
	else for (let n = 0; n < t.length; ++n) e.push(t[n]);
}
function $a(e) {
	if (e.start.type === "flow-seq-start") for (let t of e.items) t.sep && !t.value && !qa(t.start, "explicit-key-ind") && !qa(t.sep, "map-value-ind") && (t.key && (t.value = t.key), delete t.key, Ya(t.value) ? t.value.end ? Qa(t.value.end, t.sep) : t.value.end = t.sep : Qa(t.start, t.sep), delete t.sep);
}
var eo = class {
	constructor(e) {
		this.atNewLine = !0, this.atScalar = !1, this.indent = 0, this.offset = 0, this.onKeyLine = !1, this.stack = [], this.source = "", this.type = "", this.lexer = new Ga(), this.onNewLine = e;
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
		let t = Ra(e);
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
			switch (t.type === "block-scalar" ? t.indent = "indent" in e ? e.indent : 0 : t.type === "flow-collection" && e.type === "document" && (t.indent = 0), t.type === "flow-collection" && $a(t), e.type) {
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
				n && !n.sep && !n.value && n.start.length > 0 && Ja(n.start) === -1 && (t.indent === 0 || n.start.every((e) => e.type !== "comment" || e.indent < t.indent)) && (e.type === "document" ? e.end = n.start : e.items.push({ start: n.start }), t.items.splice(-1, 1));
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
				Ja(e.start) === -1 ? e.start.push(this.sourceToken) : (yield* this.pop(), yield* this.step());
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
			let t = Za(Xa(this.peek(2))), n;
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
							Qa(n, t.start), n.push(this.sourceToken), e.items.pop();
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
							if (qa(t.start, "newline")) Object.assign(t, {
								key: null,
								sep: [this.sourceToken]
							});
							else {
								let e = Za(t.start);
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
						else if (qa(t.sep, "map-value-ind")) this.stack.push({
							type: "block-map",
							offset: this.offset,
							indent: this.indent,
							items: [{
								start: i,
								key: null,
								sep: [this.sourceToken]
							}]
						});
						else if (Ya(t.key) && !qa(t.sep, "newline")) {
							let e = Za(t.start), n = t.key, r = t.sep;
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
					}) : qa(t.sep, "map-value-ind") ? this.stack.push({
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
							if (!t.explicitKey && t.sep && !qa(t.sep, "newline")) {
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
							Qa(n, t.start), n.push(this.sourceToken), e.items.pop();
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
				t.value || qa(t.start, "seq-item-ind") ? e.items.push({ start: [this.sourceToken] }) : t.start.push(this.sourceToken);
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
				let n = Za(Xa(t));
				$a(e);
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
				let t = Za(Xa(e));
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
				let t = Za(Xa(e));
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
function to(e) {
	let t = e.prettyErrors !== !1;
	return {
		lineCounter: e.lineCounter || t && new Ka() || null,
		prettyErrors: t
	};
}
function no(e, t = {}) {
	let { lineCounter: n, prettyErrors: r } = to(t), i = new eo(n?.addNewLine), a = new Ma(t), o = null;
	for (let t of a.compose(i.parse(e), !0, e.length)) if (!o) o = t;
	else if (o.options.logLevel !== "silent") {
		o.errors.push(new Ji(t.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
		break;
	}
	return r && n && (o.errors.forEach(Xi(e, n)), o.warnings.forEach(Xi(e, n))), o;
}
function ro(e, t, n) {
	let r;
	typeof t == "function" ? r = t : n === void 0 && t && typeof t == "object" && (n = t);
	let i = no(e, n);
	if (!i) return null;
	if (i.warnings.forEach((e) => Er(i.options.logLevel, e)), i.errors.length > 0) {
		if (i.options.logLevel !== "silent") throw i.errors[0];
		i.errors = [];
	}
	return i.toJS(Object.assign({ reviver: r }, n));
}
//#endregion
//#region src/time-ago.ts
var io = 60, ao = 3600, oo = (e, t) => {
	let n = new Intl.RelativeTimeFormat(t);
	return e < ao ? n.format(-Math.max(1, Math.floor(e / io)), "minute") : n.format(-Math.floor(e / ao), "hour");
}, so = (e, t) => `${e} × ${t}`, A = {
	common: {
		increase: "Increase",
		decrease: "Decrease",
		cancel: "Cancel",
		close: "Close",
		apply: "Apply",
		applying: "Applying…",
		auto: "Auto",
		size: so,
		sizeInPixels: (e, t) => `${so(e, t)} px`,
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
	displays: {
		none: "Studio found no display. Add yours in Home Assistant, where displays nearby show up by themselves. It appears here as soon as Home Assistant has reached it once.",
		openIntegrations: "Open integrations",
		loading: "Loading the displays…",
		loadFailed: "Home Assistant does not tell Studio about the displays right now. Studio asks again by itself.",
		unreadable: "Studio cannot read its file with the settings of the displays, so it keeps none of them up to date and nothing can be changed here. The file is left as it is. Restore opendisplay_studio.schedules from a backup and restart Home Assistant.",
		damaged: "The stored settings of this display cannot be used, so Studio does not keep it up to date. Choose them again.",
		unreachable: "Not reachable now",
		power: {
			battery: "Battery",
			external: "Cable",
			unknown: "Power source unknown"
		},
		dashboard: "Usual dashboard",
		choose: "Choose a dashboard",
		noneFits: "No dashboard fits this display yet. Make one for it, set it to Ready and save it.",
		draft: (e) => `${e} (draft)`,
		broken: (e) => `${e} (broken)`,
		otherSize: (e) => `${e} (other size)`,
		deleted: "A deleted dashboard",
		automatic: "Keep up to date",
		lastUpdate: "Last update",
		never: "None from Studio yet",
		next: "Next update",
		whenNeeded: (e) => `When something in the dashboard changes. Longest interval: ${e}.`,
		more: "More",
		shortest: "Shortest interval",
		longest: "Longest interval",
		byDefault: (e) => `Default (${e})`,
		intervalHelp: "Studio waits at least the shortest interval between two updates. After the longest one it checks the dashboard even if nothing seems to have changed. The same picture is not sent again.",
		batteryWarning: "Updates more often than every 15 minutes empty the battery sooner.",
		maybeBatteryWarning: "Home Assistant does not know how this display gets its power. On a battery, updates more often than every 15 minutes empty it sooner.",
		quietHours: "Quiet hours",
		quietFrom: "From",
		quietTo: "To",
		quietHelp: "Studio does not update the display by itself then. What you or an automation send still goes out.",
		quietSame: "Choose an end that differs from the start.",
		studioOnly: "Studio only",
		studioOnlyHelp: "These limits hold only for Studio. Other apps and automations that send a picture with OpenDisplay are not held back. Studio sends over their picture after the longest interval at the latest.",
		waiting: {
			other: (e) => `“${e}” is waiting for this display.`,
			at: (e) => `About ${e}.`,
			minimum_interval: (e) => `The display was updated a short time ago. Shortest interval: ${e}.`,
			uploading: "Another picture is on its way to the display.",
			queued_picture: "The display is asleep, and a picture that was sent before waits for it. That one goes first.",
			automation: "A picture that an automation asked for goes first.",
			quiet_hours: "The display has quiet hours now.",
			other_display: "Studio is updating another display first.",
			retry: "The last try did not work. Studio tries again.",
			starting: "Home Assistant has just started. Studio waits until everything is there.",
			display_unavailable: "Home Assistant cannot reach the display. Studio goes on when it is back.",
			display_size: "The dashboard does not fit any more: the display was turned or has another size. Change the dashboard, or choose another one.",
			dashboard_missing: "The dashboard was deleted. The display keeps its picture until you choose another one.",
			dashboard_draft: "The dashboard is a draft. Set it to Ready and save it, and Studio goes on.",
			dashboard_broken: "The dashboard is broken. The list of dashboards says what is wrong with it.",
			unknown: "An update is waiting."
		},
		failures: {
			display_unknown: "OpenDisplay does not know this display any more.",
			display_unavailable: "Home Assistant cannot reach the display now, so Studio cannot tell whether the dashboard fits. Try again when it is back.",
			display_size: "The dashboard has another size than the display. Choose one that was made for it.",
			dashboard_unknown: "This dashboard was deleted.",
			dashboard_draft: "This dashboard is a draft. Set it to Ready first.",
			dashboard_broken: "This dashboard is broken and cannot be shown.",
			invalid_schedule: "These settings do not fit together. Nothing changed.",
			save_unconfirmed: "Studio could not check that this was saved. Reload the page to see what is stored."
		},
		changeFailed: "Could not change the settings of the display",
		noAnswer: "No answer came, so Studio does not know whether this was saved. Once Home Assistant is back, what is stored shows in the settings, under Displays.",
		offer: {
			keep: (e) => `Keep ${e} up to date with this dashboard`,
			ask: "Studio can send this dashboard again whenever something in it changes.",
			returns: (e, t) => `${e} is kept up to date with “${t}”, which returns at the next update.`,
			kept: (e) => `Studio now keeps ${e} up to date with this dashboard. You can change that in the settings, under Displays.`
		},
		guide: {
			willKeep: (e) => `When you send it, Studio also keeps ${e} up to date with it: it sends the dashboard again when something in it changes.`,
			replaces: (e, t) => `The usual dashboard of ${e} is “${t}”. This one takes its place.`,
			mayReplace: (e) => `If ${e} has another usual dashboard, this one takes its place.`,
			kept: (e) => `Studio keeps ${e} up to date with this dashboard. You can change that in the settings, under Displays.`,
			notKept: (e, t) => `Studio does not keep ${e} up to date with this dashboard yet. ${t}`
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
		useSize: (e, t) => `Use ${so(e, t)}`,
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
		automaticLayout: "This element is in an automatic layout. Change its place and size in the YAML tab.",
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
			row: "a row",
			column: "a column",
			grid: "a grid",
			masonry: "a masonry"
		}[t] ?? t}.`,
		refusedBecause: (e, t) => e === "type" ? "Its type needs a fixed place." : e === "rotation" ? "It is rotated." : e === "visible" ? "Its visibility is not a single expression." : `An expression sets its ${t}.`,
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
		placedByContainer: "The container decides the place. To change the order, drag the element in the structure, or select it on the canvas and press an arrow key.",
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
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, showing data from ${oo(n, "en")}`,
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
		subtitle: "Displays, fonts, widgets and a look at your dashboards",
		open: "Open settings",
		back: "Back to dashboards",
		sections: "Settings sections",
		tabs: {
			overview: "Overview",
			displays: "Displays",
			fonts: "Fonts",
			widgets: "Widgets"
		},
		soon: "Coming soon",
		about: {
			overview: "A look at what you have built so far.",
			displays: "Your displays, and the dashboard that Studio keeps up to date on each of them. Studio sends it again when something in it changes. Changes here are saved at once.",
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
}, co = Object.values(/* @__PURE__ */ Object.assign({ "../../custom_components/opendisplay_studio/palettes.json": _n })).map((e) => ro(String(e)))[0], lo = Object.keys(co), uo = A.palettes, fo = Object.fromEntries(lo.map((e) => [e, co[e].colors.map((e) => e.value)])), po = Object.fromEntries(lo.map((e) => [e, co[e].colors])), mo = "accent", ho = (e, t) => [...lo].sort((e, n) => Number(n === t) - Number(e === t)).flatMap((e) => co[e].colors).find((t) => t.value === e || t.id === e), go = (e) => ho(e)?.hex ?? (e.startsWith("#") ? e : void 0), _o = (e, t) => {
	let n = e === "accent" ? co[t].accent : e;
	return co[t].colors.find((e) => e.value === n || e.id === n)?.hex;
}, vo = (e) => {
	if (e === "accent") return A.colors.accent;
	let t = /^gray(\d+)$/.exec(e);
	return t ? A.colors.gray(Number(t[1])) : A.colors.names[e] ?? e;
}, yo = (e, t) => vo(ho(e, t)?.id ?? e), j = (e, t, n, r, i = !1) => ({
	id: `solum-${e}`,
	manufacturer: "SOLUM",
	name: `Newton Pro ${t}`,
	width: n,
	height: r,
	palettes: i ? ["bw"] : ["bw", "bwry"],
	defaultPalette: i ? "bw" : "bwry"
}), bo = [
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
		palettes: lo,
		defaultPalette: "bw"
	}
], xo = (e) => bo.find((t) => t.id === e) ?? bo[0], So = (e) => e in uo, Co = Symbol("unchanged"), wo = "transparent", To = /^\s*(-?\d+)\s*[,;\s]\s*(-?\d+)\s*$/, Eo = (e) => typeof e == "object" && !!e && Object.keys(e).length === 0, Do = {
	flags: {
		toForm: (e) => typeof e == "string" && e !== "" ? e.split(",") : [],
		fromForm: (e) => Array.isArray(e) && e.length > 0 ? e.join(",") : null
	},
	points: {
		toForm: (e) => Array.isArray(e) ? e.map((e) => String(e).replace(",", ", ")).join("\n") : "",
		fromForm: (e) => {
			if (typeof e != "string") return Co;
			let t = e.split("\n").filter((e) => e.trim() !== ""), n = [];
			for (let e of t) {
				let t = To.exec(e);
				if (!t) return Co;
				n.push([Number(t[1]), Number(t[2])]);
			}
			return n;
		}
	},
	icons: {
		toForm: (e) => Array.isArray(e) ? e.join("\n") : "",
		fromForm: (e) => typeof e == "string" ? e.split("\n").map((e) => e.trim()).filter((e) => e !== "") : Co
	},
	object: {
		toForm: (e) => e ?? {},
		fromForm: (e) => Eo(e) ? null : e
	}
}, Oo = (e) => e === void 0 || e === "" || Number.isNaN(e), ko = (e, t) => {
	if (e.nullable && e.shape === "color" && t === null) return wo;
	if (!(t === null && e.optional && !Do[e.shape])) return Do[e.shape]?.toForm(t) ?? t;
}, Ao = (e, t) => {
	if (e.nullable && e.shape === "color" && t === wo) return null;
	let n = Do[e.shape];
	return n ? n.fromForm(t) : e.optional && Oo(t) ? null : t;
}, jo = {
	grid: [],
	extra: []
}, Mo = "transparent", No = (e, t) => t.find((t) => t.type === e.primitive.type), M = (e, t, n, r, i, a = !1) => ({
	label: e,
	key: t,
	value: n,
	min: r,
	max: i,
	stored: a
}), Po = (e, t) => {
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
}, Fo = (e, t) => {
	let { width: n, height: i } = t.display, a = A.fields, o = r(e), [s, c] = o ? Ut(n) : [-n, n], [l, u] = o ? Ut(i) : [-i, i], d = o ? Ht(n) : n, f = o ? Ht(i) : i;
	return {
		grid: [
			M(a.x, "x", e.x, s, c),
			M(a.y, "y", e.y, l, u),
			M(a.width, "width", e.width, 1, d),
			M(a.height, "height", e.height, 1, f)
		],
		extra: []
	};
}, Io = (e, t) => {
	let n = e.primitive;
	if (!et(n)) return jo;
	let { width: r, height: i } = t.display, a = A.fields, o = St(n);
	return {
		grid: [
			M(a.x, "x", o.x, 0, r),
			M(a.y, "y", o.y, 0, i),
			M(a.width, "width", o.width, 1, r),
			M(a.height, "height", o.height, 1, i)
		],
		extra: []
	};
}, Lo = (e, t, n) => {
	let r = n.display, i = e.axis === "x" ? r.width : r.height, a = e.shape === "coordinate";
	return M(e.label, e.key, Number(t[e.key]), a ? 0 : Gt(e.min, r, 0), a ? i : Gt(e.max, r, i), !0);
}, Ro = (e) => e.shape === "coordinate" || e.shape === "number", zo = (e) => Ro(e) && !e.optional, Bo = (e, t, n) => {
	let r = { ...e.primitive };
	return {
		grid: t.fields.filter((e) => e.section === "layout" && zo(e)).map((e) => Lo(e, r, n)),
		extra: []
	};
}, Vo = (e) => e.geometry === "box" || e.geometry === "line", Ho = (e, t) => {
	if (e.kind !== "primitive") return !1;
	let n = No(e, t);
	return n !== void 0 && Vo(n);
}, Uo = (e, t, n, r = !1) => {
	if (e.kind === "widget") return Po(e, t);
	if (e.kind === "container") return Fo(e, t);
	let i = No(e, n);
	return i ? Vo(i) && !r ? Io(e, t) : Bo(e, i, t) : jo;
}, Wo = (e, t) => Object.fromEntries((e.nested ?? []).map((e) => [e.key, {
	label: e.label,
	selector: Ko(e, t)
}])), Go = (e) => (e.options ?? []).map((t) => {
	let n = e.optionLabels?.[t];
	return n === void 0 ? t : {
		value: t,
		label: n
	};
}), Ko = (e, t) => {
	switch (e.shape) {
		case "boolean": return { boolean: {} };
		case "enum": return { select: { options: Go(e) } };
		case "flags": return { select: {
			options: e.options ?? [],
			multiple: !0
		} };
		case "font": return { select: {
			options: e.options ?? [],
			custom_value: !0
		} };
		case "color": return { select: { options: e.nullable ? [Mo, ...t] : t } };
		case "number": return { number: {
			min: typeof e.min == "number" ? e.min : void 0,
			max: typeof e.max == "number" ? e.max : void 0,
			step: e.decimal ? "any" : void 0,
			mode: e.decimal ? "box" : void 0
		} };
		case "entity": return { entity: {} };
		case "points":
		case "icons": return { text: { multiline: !0 } };
		case "object": return { object: { fields: Wo(e, t) } };
		case "objects": return { object: {
			multiple: !0,
			label_field: e.nested?.[0]?.key,
			fields: Wo(e, t)
		} };
		default: return { text: {} };
	}
}, qo = (e, t) => ({
	name: e.key,
	label: e.label,
	selector: Ko(e, [...fo[t], "accent"])
}), Jo = (e, t, n) => (No(e, t)?.fields ?? []).filter((e) => e.visible !== !1 && e.section === n && (n === "appearance" || !zo(e))), Yo = (e, t) => {
	let n = { ...e };
	for (let e of t?.fields ?? []) {
		if (!(e.key in n)) continue;
		let t = Ao(e, n[e.key]);
		t === Co ? delete n[e.key] : n[e.key] = t;
	}
	return n;
}, Xo = [
	"absolute",
	"row",
	"column",
	"grid",
	"masonry"
], Zo = 1e4, Qo = 100, $o = 2, es = {
	gap: 8,
	padding: 8
}, ts = {
	row: "flex",
	column: "flex",
	grid: "grid",
	masonry: "masonry"
}, ns = {
	direction: !0,
	wrap: !0,
	justify: !0,
	align: !0
}, rs = {
	columns: !0,
	rows: !0
}, is = (e) => e.layoutRules ?? {}, as = (e) => e.display === "grid" || e.display === "masonry" ? e.display : e.direction === "column" ? "column" : "row", os = (e) => e.display === void 0 ? "absolute" : as(e), ss = (e, t) => ({
	key: e,
	label: t,
	shape: "number",
	section: "layout",
	unit: "px",
	min: 0,
	max: Zo,
	decimal: !0
}), cs = (e, t, n, r) => ({
	key: e,
	label: t,
	shape: "enum",
	section: "layout",
	options: Object.keys(n),
	optionLabels: n,
	default: r
}), ls = () => ({
	key: "layout",
	label: A.layoutRules.layout,
	shape: "enum",
	section: "layout",
	options: [...Xo],
	optionLabels: A.layoutRules.choices
}), us = () => [{
	...ss("gap", A.layoutRules.gap),
	default: 0
}, {
	...ss("padding", A.layoutRules.padding),
	default: 0
}], ds = (e) => {
	let t = String(e.gap ?? 0), { rowGap: n, columnGap: r } = A.layoutRules;
	return [{
		...ss("row_gap", n),
		optional: !0,
		placeholder: t
	}, {
		...ss("column_gap", r),
		optional: !0,
		placeholder: t
	}];
}, fs = (e, t, n, r) => cs("justify", e, {
	start: t,
	center: n,
	end: r,
	"space-between": A.layoutRules.spread
}, "start"), ps = (e, t, n, r) => cs("align", e, {
	start: t,
	center: n,
	end: r,
	stretch: A.layoutRules.stretch
}, "stretch"), ms = () => ({
	key: "columns",
	label: A.layoutRules.columns,
	shape: "number",
	section: "layout",
	required: !0,
	min: 1,
	max: Qo,
	default: $o
}), hs = (e) => {
	if (e === "grid" || e === "masonry") return [ms()];
	let t = A.layoutRules, n = e === "row" ? fs : ps, r = e === "row" ? ps : fs;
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
}, gs = {
	w: "auto",
	h: "auto",
	min_w: "auto",
	min_h: "auto",
	max_w: "auto",
	max_h: "auto",
	grow: 0,
	span: 1,
	row_span: 1
}, _s = (e, t) => ({
	key: e,
	label: t,
	shape: "number",
	section: "layout",
	min: 1,
	max: Qo,
	default: gs[e]
}), vs = () => ({
	key: "grow",
	label: A.layoutRules.fill,
	shape: "boolean",
	section: "layout",
	default: gs.grow
}), ys = (e, t) => {
	if (e === "masonry") return [];
	if (e === "grid") {
		let { span: e, rowSpan: t } = A.layoutRules;
		return [_s("span", e), _s("row_span", t)];
	}
	return Cs(t).some(({ key: e }) => e === "grow") ? [] : [vs()];
}, bs = [
	"rows",
	"aspect_ratio",
	"grow",
	"shrink",
	"align_self"
], xs = (e) => e !== "grow" && bs.some((t) => t === e), Ss = (e) => Array.isArray(e) ? e.join(" ") : String(e), Cs = (e) => {
	let t = is(e), { columns: n, padding: r } = t, i = [];
	if (Array.isArray(n)) {
		let e = n.length;
		i.push({
			key: "columns",
			text: Ss(n),
			replacement: e
		});
	}
	if (Array.isArray(r)) {
		let [e] = r;
		i.push({
			key: "padding",
			text: Ss(r),
			replacement: e
		});
	}
	for (let e of bs) {
		let n = t[e];
		n !== void 0 && (e !== "grow" || n !== 0 && n !== 1) && i.push({
			key: e,
			text: Ss(n)
		});
	}
	return i;
}, ws = (e, t) => {
	if (be(t)) return gs[t];
	let n = is(e), r = [...us(), ...hs(as(n))].find((e) => e.key === t);
	return r?.required ? void 0 : r?.default;
}, Ts = (e, t, n) => {
	if (n != null && n !== ws(e, t)) {
		e.layoutRules = {
			...e.layoutRules,
			[t]: n
		};
		return;
	}
	e.layoutRules && (Reflect.deleteProperty(e.layoutRules, t), Object.keys(e.layoutRules).length === 0 && delete e.layoutRules);
}, Es = (e, { columns: t = $o }) => e === "masonry" && Array.isArray(t) ? t.length : t, Ds = (e) => {
	let t = Object.entries(e.layoutRules ?? {}).filter(([e]) => be(e));
	return t.length > 0 ? Object.fromEntries(t) : void 0;
}, Os = (e, t) => {
	if (t === "absolute") return Ds(e);
	let n = {
		...r(e) ? {} : es,
		...structuredClone(e.layoutRules)
	}, i = ts[t] === "flex";
	for (let e of Object.keys(i ? rs : ns)) Reflect.deleteProperty(n, e);
	return Object.assign(n, { display: ts[t] }), t === "row" && Reflect.deleteProperty(n, "direction"), t === "column" && Object.assign(n, { direction: "column" }), t === "masonry" && Reflect.deleteProperty(n, "rows"), (t === "grid" || t === "masonry") && Object.assign(n, { columns: Es(t, is(e)) }), n;
}, ks = (e, t) => {
	let n = Os(e, t), r = t === "absolute" ? void 0 : ts[t], i = ({ key: e }) => !(n && e in n) || e === "columns" && t === "masonry", a = (e, t) => Cs(e).filter(t).map((t) => ({
		item: e.name,
		rule: t
	}));
	return {
		rules: n,
		discarded: [...a(e, i), ...e.children.flatMap((e) => a(e, ({ key: e }) => xe(e, r)))]
	};
}, As = [
	"min_w",
	"max_w",
	"min_h",
	"max_h"
], js = [
	"auto",
	"px",
	"%"
], Ms = 1e3, Ns = 100, Ps = 100, Fs = (e) => As.some((t) => t === e), Is = (e) => e.endsWith("w"), Ls = (e) => Is(e) ? "width" : "height", Rs = (e) => e === void 0 || e === "auto" ? "auto" : typeof e == "number" ? "px" : "%", zs = (e) => e === void 0 || e === "auto" ? null : typeof e == "number" ? e : Number.parseFloat(e), Bs = (e, t, { limits: n }) => t === "%" ? Ms : n[Ls(e)], Vs = (e) => e < Ms ? Math.max(0, e) : 999, Hs = (e) => {
	let [t, n] = String(e).split("e-");
	if (n === void 0) return `${e}`;
	let [, r = ""] = t.split("."), i = r.length + Number(n);
	return e.toFixed(Math.min(i, Ns));
}, Us = (e, t, n, r) => t === "%" ? `${Hs(Vs(n))}%` : S(n, 0, Bs(e, t, r)), Ws = (e, { frame: t }) => t && Math.round(t[Ls(e)]), Gs = (e, { layout: t }) => t === "grid" || t === "masonry" && Is(e), Ks = (e) => e === 0 ? 0 : Math.max(1, Math.round(e)), qs = (e, t, n) => {
	let r = n.whole[Ls(e)];
	if (!r || r < 0) return 100;
	if (typeof t == "number") return Ks(100 * t / r);
	let i = n.frame?.[Ls(e)];
	return !i || !Fs(e) && Gs(e, n) ? 100 : Ks(100 * i / r);
}, Js = (e, t, n) => {
	let r = n.whole[Ls(e)], i = Rs(t) === "%" ? zs(t) : null;
	return r && r > 0 && i !== null ? Ks(r * i / 100) : Ws(e, n) || Ps;
}, Ys = (e, t, n, r) => t === "auto" ? null : Us(e, t, (t === "%" ? qs : Js)(e, n, r), r), Xs = ({ layoutRules: e }) => {
	let t = e && "padding" in e ? e.padding ?? 0 : 0;
	if (!Array.isArray(t)) return [2 * t, 2 * t];
	let [n, r, i = n, a = r] = t;
	return [a + r, n + i];
}, Zs = (e, t, n) => {
	let { columns: r, gap: i = 0, column_gap: a = i } = t.layoutRules ?? {};
	if (typeof r != "number") return;
	let { span: o = 1 } = e.layoutRules ?? {}, s = Math.min(o, r);
	return s * (Math.max(0, n - a * (r - 1)) / r) + (s - 1) * a;
}, Qs = (e, t, n, { width: r, height: i }) => {
	let [a, o] = Xs(t), s = r - a;
	return {
		width: n === "grid" || n === "masonry" ? Zs(e, t, s) : s,
		height: n === "grid" ? void 0 : i - o
	};
}, $s = (e) => e.kind === "widget" || e.kind === "primitive" && e.primitive.type === "dlimg", ec = (e, t) => $s(e) ? {
	width: Ht(t.width),
	height: Ht(t.height)
} : {
	width: Zo,
	height: Zo
}, tc = (e, t, n, r, i = {}) => {
	let a = i[t.id], o = i[e.id];
	return {
		layout: n,
		frame: o && a && {
			...o,
			x: o.x - a.x,
			y: o.y - a.y
		},
		whole: a ? Qs(e, t, n, a) : {},
		limits: ec(e, r)
	};
}, nc = (e, t) => {
	for (let n of e) {
		let e = Be(n, t);
		if (!e) continue;
		let { field: r } = e, i = n.kind === "primitive" && No(n, t)?.fields, a = i && i.find((e) => e.key === r);
		return {
			name: n.name,
			label: a ? a.label : r,
			blocker: e
		};
	}
}, rc = (e, t) => e.box.x - t.box.x || e.box.y - t.box.y, ic = (e, t) => e.box.y - t.box.y || e.box.x - t.box.x, ac = (e, { box: t }) => t.y + t.height / 2 < e.box.y + e.box.height, oc = (e) => {
	let t = [];
	for (let n of e.toSorted(ic)) {
		let e = t.at(-1);
		e && ac(e[0], n) ? e.push(n) : t.push([n]);
	}
	return t.flatMap((e) => e.toSorted(rc));
}, sc = (e, t, n = {}) => {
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
		row: () => a.toSorted(rc),
		column: () => a.toSorted(ic),
		grid: () => oc(a),
		masonry: () => oc(a),
		absolute: () => a
	}[t]().map(({ item: e }) => e);
}, cc = (e, t) => e.kind === "container" ? r(e) : e.kind === "widget" || No(e, t)?.geometry === "box", lc = (e, t, n, r) => {
	if (n === "absolute") return;
	let i = ec(e, r), a = Math.min(t.width, i.width), o = Math.min(t.height, i.height);
	e.layoutRules = {
		...n !== "grid" && n !== "masonry" && a > 0 && { w: a },
		...o > 0 && { h: o },
		...e.layoutRules
	};
}, uc = (e, t, n, r) => {
	cc(e, n) && lc(e, C(e), t, r);
}, dc = (e, t, n, r, i) => {
	e.children = sc(e, t, i);
	for (let i of e.children) uc(i, t, n, r);
}, fc = "opendisplay_color", pc = "opendisplay_ranges", mc = "opendisplay_font", hc = (e, t) => fc in e ? { select: { options: [...fo[t], mo] } } : e, gc = (e) => typeof e == "object" && !!e, _c = (e) => {
	let t = Array.isArray(e.options) ? e.options : [], n = {};
	return {
		options: t.flatMap((e) => typeof e == "string" ? [e] : !gc(e) || typeof e.value != "string" ? [] : (typeof e.label == "string" && (n[e.value] = e.label), [e.value])),
		labels: n
	};
}, vc = (e) => typeof e == "number" ? e : void 0, yc = (e) => {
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
	if (fc in n) return e.optional ? {
		...t,
		shape: "color",
		nullable: !0,
		emptyLabel: A.common.auto
	} : {
		...t,
		shape: "color"
	};
	if (mc in n) return {
		...t,
		shape: "font"
	};
	let r = n[pc];
	if (gc(r)) return {
		...t,
		shape: "ranges",
		max: vc(r.max)
	};
	let i = n.number;
	if (gc(i)) return {
		...t,
		shape: "number",
		min: vc(i.min),
		max: vc(i.max),
		decimal: i.step === "any" || void 0,
		unit: typeof i.unit_of_measurement == "string" ? i.unit_of_measurement : void 0
	};
	let a = n.select;
	if (gc(a) && a.multiple !== !0) {
		let { options: e, labels: n } = _c(a);
		return {
			...t,
			shape: "enum",
			options: e,
			optionLabels: n
		};
	}
	let o = n.text;
	if (gc(o)) return {
		...t,
		shape: o.multiline === !0 ? "text" : "string"
	};
}, bc = (e) => typeof e == "string" || typeof e == "number" || typeof e == "boolean" || Array.isArray(e), xc = (e) => e.default === void 0 ? e.optional ? null : "boolean" in e.selector ? !1 : "number" in e.selector ? 0 : "" : e.default, Sc = (e) => Object.fromEntries(e.options.flatMap((e) => e.fields).map((e) => [e.key, xc(e)])), Cc = (e, t) => {
	let n = new Set(t.options.flatMap((e) => e.fields.map((e) => e.key)));
	return Object.fromEntries(Object.entries(e).filter((e) => n.has(e[0]) && bc(e[1])));
}, wc = (e) => Object.values(e.selector).some((e) => typeof e == "object" && !!e && "multiple" in e), Tc = (e, t) => {
	let n = t.map((e) => e.id);
	return wc(e) ? n : n[0] ?? "";
}, Ec = (e, t) => (Array.isArray(t) ? t : [t]).filter((e) => typeof e == "string" && e !== "").map((t) => e.find((e) => e.id === t) ?? { id: t }), Dc = (e, t, n, r) => {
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
}, Oc = (e, t) => t ? e.map((e) => ({
	...e,
	fields: e.fields.filter((e) => e.key !== "use24h")
})).filter((e) => e.fields.length) : e, kc = (e) => e.kind === "widget" ? e.widget.type : e.kind === "container" ? "container" : e.primitive.type, Ac = (e, t) => {
	let n = new Set(e.map((e) => e.name)), r = e.filter((e) => kc(e) === t).length + 1;
	for (; n.has(`${t}_${r}`);) r += 1;
	return `${t}_${r}`;
}, jc = () => Math.floor(Math.random() * 256), Mc = () => {
	let e = globalThis.crypto;
	if (typeof e?.randomUUID == "function") return e.randomUUID();
	let t = /* @__PURE__ */ new Uint8Array(16);
	typeof e?.getRandomValues == "function" ? e.getRandomValues(t) : t.forEach((e, n) => {
		t[n] = jc();
	}), t[6] = t[6] & 15 | 64, t[8] = t[8] & 63 | 128;
	let n = [...t].map((e) => e.toString(16).padStart(2, "0"));
	return `${n.slice(0, 4).join("")}-${n.slice(4, 6).join("")}-${n.slice(6, 8).join("")}-${n.slice(8, 10).join("")}-${n.slice(10).join("")}`;
}, Nc = (e, t, n) => S(t, Gt(e.min, n, t), Gt(e.max, n, t)), Pc = (e, t, n, r, i, a) => {
	let o = e.primitive, s = a?.fields.find((e) => e.key === t);
	if (s?.shape === "coordinate") {
		let i = C(e), a = { ...o }, c = Number(Reflect.get(a, t)), l = s.axis === "x", u = (l ? i.x : i.y) - c, [d, f] = ln(l ? r.x : r.y, l ? r.width : r.height, l ? i.width : i.height);
		Object.assign(o, { [t]: S(n, d - u, f - u) });
		return;
	}
	s?.shape === "number" && s.section === "layout" && Object.assign(o, { [t]: Nc(s, n, i) });
}, Fc = (e, t, n, r, i) => {
	t === "x" && (e.x = S(n, ...ln(r.x, r.width, e.width))), t === "y" && (e.y = S(n, ...ln(r.y, r.height, e.height))), t === "width" && (e.width = S(n, 1, Ht(i.width))), t === "height" && (e.height = S(n, 1, Ht(i.height)));
}, Ic = (e, t, n, r, i) => {
	if (t === "x") {
		let t = e.x_end - e.x_start;
		e.x_start = S(n, ...ln(r.x, r.width, t + 1)), e.x_end = e.x_start + t;
	}
	if (t === "y") {
		let t = e.y_end - e.y_start;
		e.y_start = S(n, ...ln(r.y, r.height, t + 1)), e.y_end = e.y_start + t;
	}
	t === "width" && (e.x_end = S(e.x_start + Math.max(1, n) - 1, e.x_start + 1, e.x_start + Ht(i.width) - 1)), t === "height" && (e.y_end = S(e.y_start + Math.max(1, n) - 1, e.y_start + 1, e.y_start + Ht(i.height) - 1));
}, Lc = (e, t, n, r, i) => {
	let a = an(r);
	if (e.kind === "widget") {
		t === "padding" && (e.layout.padding = S(n, 0, 128)), Fc(e.frame, t, n, a, r.display);
		return;
	}
	if (e.kind === "container") {
		let o = {
			width: e.width,
			height: e.height
		};
		Fc(e, t, n, a, r.display), e.grouped && Ae(t) === "size" && rn(e, e.width / Math.max(1, o.width), e.height / Math.max(1, o.height), i, r.display);
		return;
	}
	let o = e.primitive;
	et(o) ? Ic(o, t, n, a, r.display) : Pc(e, t, n, a, r.display, No(e, i));
}, Rc = (e, n, i, a, o) => {
	let c = s(e.items, n);
	if (!c || c.item.locked) return;
	let { item: l, offset: u } = c;
	if (t(l) && r(l) && (i === "x" || i === "y")) {
		l[i] = a, cn(l, e.display);
		return;
	}
	w(l, u.x, u.y), Lc(l, i, zc(i, a, u), e, o), w(l, -u.x, -u.y), cn(l, e.display);
}, zc = (e, t, n) => e === "x" ? t + n.x : e === "y" ? t + n.y : t, Bc = (e, t, n) => {
	t === "padding" && (e.display.padding = S(n, 0, Math.floor((Math.min(e.display.width, e.display.height) - 1) / 2))), t === "snapSize" && (e.display.snapSize = S(n, 1, 256));
	let r = Me(e.items);
	for (let t of e.items) r.allows("drag", [t.id]) && sn(t, e);
}, Vc = (e, t) => {
	fo[e.display.palette].includes(t) && (e.display.background = t);
}, Hc = (e, t, n) => {
	let r = c(e.items, t);
	r && (r[n] = !r[n]);
}, Uc = (e, t) => {
	_(e, t);
}, Wc = (e, t, n, r) => {
	if (r === "inside") {
		g(e, t, n || void 0, w);
		return;
	}
	te(e, t, n, r, w);
}, Gc = (e, t, n) => {
	let r = c(e.items, t), i = n.trim();
	r && i && (r.name = i.slice(0, 100));
}, Kc = (e, t, n) => {
	let r = c(e.items, t);
	r?.kind === "widget" && (r.widget.options = {
		...r.widget.options,
		...n
	});
}, qc = (e, t, n, r) => {
	let i = c(e.items, t);
	i?.kind === "widget" && (i.widget.sources = {
		...i.widget.sources,
		[n]: r
	});
}, Jc = (e, t, n, i, a) => {
	let o = s(e.items, t);
	if (o?.item.kind !== "primitive" || o.item.locked) return;
	let c = o.item, l = ["x", "y"].some((e) => c.expressions?.[e]), u = o.parent !== void 0 && r(o.parent);
	if (n === "anchor" && typeof i == "string" && !l && !u) {
		Ct(c.primitive, i, a);
		return;
	}
	c.primitive = {
		...c.primitive,
		[n]: i
	};
}, Yc = (e, t, n) => {
	let r = c(e.items, t);
	if (!(r?.kind !== "primitive" || r.locked) && (r.primitive = {
		...r.primitive,
		...n
	}, r.expressions)) {
		for (let e of Object.keys(n)) delete r.expressions[e];
		Object.keys(r.expressions).length === 0 && delete r.expressions;
	}
}, Xc = (e, t, n, r) => {
	let i = c(e.items, t);
	if (i?.kind !== "primitive") return;
	let a = No(i, r), o = Yo(n, a);
	for (let t of a?.fields ?? []) {
		let n = o[t.key];
		t.shape === "number" && typeof n == "number" && (o[t.key] = Nc(t, n, e.display));
	}
	i.primitive = {
		...i.primitive,
		...o
	};
}, Zc = (e, t, n, r) => {
	let i = an(r), a = Math.min(e.layout.defaultSize?.width ?? 240, i.width), o = Math.min(e.layout.defaultSize?.height ?? 144, i.height);
	return {
		id: Mc(),
		name: Ac(l(r.items), e.id),
		kind: "widget",
		locked: !1,
		hidden: !1,
		widget: {
			type: e.id,
			version: e.version,
			sources: Object.fromEntries(e.sources.map((e) => [e.key, []])),
			options: Sc(e)
		},
		frame: {
			x: S(Math.round(t - a / 2), i.x, i.x + i.width - a),
			y: S(Math.round(n - o / 2), i.y, i.y + i.height - o),
			width: a,
			height: o
		},
		layout: { padding: 0 }
	};
}, Qc = (e, t, n, r, i) => {
	let { width: a, height: o } = i.display, s = Xt(e.find((e) => e.type === t.trim()), {
		x: Math.round(a / 2),
		y: Math.round(o / 2),
		displayWidth: a,
		displayHeight: o
	});
	if (!s) return;
	let c = {
		id: Mc(),
		name: Ac(l(i.items), s.type),
		kind: "primitive",
		locked: !1,
		hidden: !1,
		primitive: s
	}, u = C(c);
	return w(c, Math.round(n - (u.x + u.width / 2)), Math.round(r - (u.y + u.height / 2))), sn(c, i), c;
}, $c = (e, t) => {
	let n = an(e), r = l(e.items).length * Math.max(e.display.snapSize, 5) * 3 % Math.max(1, Math.min(n.width, n.height) / 3);
	return {
		x: on(n.x + Math.min(24 + r, Math.max(0, n.width - 1)), e, t),
		y: on(n.y + Math.min(24 + r, Math.max(0, n.height - 1)), e, t)
	};
}, el = (e, n) => {
	let r = c(e.items, n);
	return r && t(r) && !r.locked ? r : void 0;
}, tl = (e, t, n, r) => {
	let i = c(e.items, t);
	i && !i.locked && Ts(i, n, r);
}, nl = (e, t) => {
	let { rules: n } = ks(e, t);
	n ? e.layoutRules = n : delete e.layoutRules;
}, rl = (e, t, i, a, o) => {
	let c = el(e, t);
	if (!c || n(c)) return;
	let { children: l } = c;
	if (!r(c)) {
		if (nc(l, a)) return;
		dc(c, i, a, e.display, o);
		let n = s(e.items, t)?.parent;
		n && r(n) && lc(c, o?.[t] ?? c, os(n.layoutRules ?? {}), e.display);
	}
	nl(c, i);
}, il = (e, t) => {
	let n = el(e, t.id);
	if (!n) return;
	let { x: r, y: i, width: a, height: o, children: s } = t;
	Object.assign(n, {
		x: r,
		y: i,
		width: a,
		height: o,
		children: s
	}), nl(n, "absolute");
}, al = (e, t) => {
	if (t === "visible") return !e.hidden;
	if (e.kind === "primitive") return Object.entries(e.primitive).find(([e]) => e === t)?.[1];
}, ol = (e, t, n, r) => {
	let i = c(e.items, t);
	if (!i || i.locked) return;
	let a = { ...i.expressions };
	r === null ? delete a[n] : a[n] = r ?? ze(al(i, n)), Object.keys(a).length === 0 ? delete i.expressions : i.expressions = a;
}, sl = (e) => Array.isArray(e) && e.length === 2 && e.every((e) => typeof e == "number"), cl = (e) => Array.isArray(e) ? e.filter(sl).map(([e, t]) => [e, t]) : [], ll = (e) => e.length < 256, ul = (e) => e.length > 3, dl = (e) => {
	if (!ll(e) || e.length === 0) return e;
	let [t, n] = e[e.length - 1], [r, i] = e[0];
	return [...e, [Math.round((t + r) / 2), Math.round((n + i) / 2)]];
}, fl = (e, t) => ul(e) ? e.filter((e, n) => n !== t) : e, pl = (e, t, n, r) => e.map((e, i) => i === t ? n === 0 ? [r, e[1]] : [e[0], r] : e), ml = (e, t, n) => e.map((e, r) => r === t ? n : e), hl = (e, t, n) => ll(e) ? [
	...e.slice(0, t + 1),
	n,
	...e.slice(t + 1)
] : e, gl = (e, t) => [Math.round((e[0] + t[0]) / 2), Math.round((e[1] + t[1]) / 2)], _l = (e) => {
	if (e.type === "polygon") return cl(e.points);
	if (e.type === "line") return [[e.x_start, e.y_start], [e.x_end, e.y_end]];
}, vl = (e, t) => {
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
}, yl = (e, n) => {
	let r = n ? s(e, n)?.item : void 0;
	return r && t(r) ? r : void 0;
}, bl = (e) => t(e) ? 1 + Math.max(0, ...e.children.map(bl)) : 0, xl = (e, t, n, i) => {
	let { items: a } = e, o = yl(a, n);
	if (!o || !r(o)) return;
	if (o.locked) return {
		reason: "locked",
		container: o.name
	};
	let s = nc(t, i);
	if (s) return {
		reason: "placement",
		element: s,
		layout: os(o.layoutRules ?? {})
	};
	let c = d(a, o.id).length + 1, l = t.find((e) => c + bl(e) > 8);
	return l && {
		reason: "depth",
		name: l.name
	};
}, Sl = ({ name: e, label: t, blocker: n }, r, i = !1) => {
	let a = A.layoutRules, o = i ? a.groupOutside : a.groupFirst;
	return [
		a.refused(e, r),
		a.refusedBecause(n.field, t),
		...n.wrapperHelps ? [o] : []
	].join(" ");
}, Cl = (e, t = !1) => e.reason === "locked" ? A.layoutRules.lockedContainer(e.container) : e.reason === "depth" ? A.layoutRules.tooDeep(e.name, 8) : Sl(e.element, e.layout, t), wl = (e, t, n, r, i) => {
	let a = t.map(({ item: e }) => e), o = xl(e, a, n, i), s = yl(e.items, n);
	if (o || !s) return o;
	let c = os(s.layoutRules ?? {});
	for (let { item: n, hasSize: r } of t) r || uc(n, c, i, e.display), Pl(n, e.display, i);
	s.children.splice(r ?? s.children.length, 0, ...a);
}, Tl = (e, t) => {
	if (e.kind !== "widget") return {
		item: e,
		hasSize: !1
	};
	let n = t.find(({ id: t }) => t === e.widget.type)?.layout.defaultSize;
	return n && (e.widget.fallbackSize = { ...n }), {
		item: e,
		hasSize: !0
	};
}, El = (e, t) => d(e, t).some(r), Dl = (e, t) => {
	let n = s(e, t)?.parent;
	return n !== void 0 && r(n);
}, Ol = (e, t) => t.some((t) => El(e, t)), kl = async ({ items: e }, t, n, i) => {
	let a = t.flatMap((t) => {
		let n = s(e, t)?.parent;
		return n && r(n) ? [n.id] : [];
	}), [o, c] = await Promise.all([n(), Promise.all([...new Set(a)].map(i))]);
	return o && {
		bounds: o.itemBounds,
		freed: c
	};
}, Al = (e, n, r) => {
	let i = n ? s(e, n) : void 0;
	if (!i || !t(i.item)) return {
		x: 0,
		y: 0
	};
	let a = El(e, i.item.id) ? r[i.item.id] : void 0;
	if (a) return {
		x: a.x,
		y: a.y
	};
	let { x: o, y: c } = Al(e, i.parent?.id, r);
	return {
		x: o + i.item.x,
		y: c + i.item.y
	};
}, jl = (e, t, { bounds: n, freed: r }) => {
	let i = s(e, t);
	if (!i) return;
	let { parent: a } = i, o = r.find(({ container: e }) => e.id === a?.id)?.container.children.find((e) => e.id === t), c = structuredClone(o ?? i.item), l = Al(e, a?.id, n);
	return w(c, l.x, l.y), c;
}, Ml = (e, t, n) => {
	if (e.kind === "widget") return [e.frame[t]];
	if (e.kind === "container") return [e[t]];
	let { primitive: r } = e, i = { ...r }, { fields: a = [] } = n.find(({ type: e }) => e === r.type) ?? {};
	return a.flatMap((e) => {
		let n = i[e.key];
		return e.shape === "points" ? cl(n).map(([e, n]) => t === "x" ? e : n) : e.shape === "coordinate" && e.axis === t && typeof n == "number" ? [n] : [];
	});
}, Nl = (e, t) => {
	let [n, r] = Ut(t);
	return Math.max(0, n - Math.min(...e)) || Math.min(0, r - Math.max(...e));
}, Pl = (e, { width: t, height: n }, r) => w(e, Nl(Ml(e, "x", r), t), Nl(Ml(e, "y", r), n)), Fl = (e, { itemId: t, targetId: n, edge: r }) => {
	let i = s(e, t), a = yl(e, Ne(e, n, r));
	if (!(!i || i.parent?.id === a?.id)) return {
		from: i.parent,
		to: a
	};
}, Il = (e, t, n) => {
	let r = s(e.items, t.itemId)?.item, i = Fl(e.items, t)?.to;
	if (!(!r || !i)) return xl(e, [r], i.id, n);
}, Ll = (e, t) => {
	let n = t && Se(t);
	return e.flatMap((e) => Cs(e).filter(({ key: e }) => xe(e, n)).map((t) => ({
		item: e.name,
		rule: t
	})));
}, Rl = (e, t) => {
	let n = s(e, t.itemId)?.item, r = Fl(e, t);
	return !n || !r?.from ? [] : Ll([n], r.to);
}, zl = (e, t) => {
	let n = Fl(e, t);
	return !n || n.to && r(n.to) ? !1 : Ol(e, n.to ? [t.itemId, n.to.id] : [t.itemId]);
}, Bl = (e, { targetId: t, edge: n }) => n === "inside" ? void 0 : x(e, t, n)?.index, Vl = (e, t, n, r) => {
	let { items: i } = e, a = s(i, t.itemId)?.item;
	if (!a || Il(e, t, r)) return;
	let o = Dl(i, a.id);
	_(e, a.id);
	let c = Bl(i, t);
	wl(e, [{
		item: a,
		hasSize: o
	}], n, c, r);
}, Hl = (e, t, n, r, i) => {
	let { items: a } = e, o = jl(a, t.itemId, r);
	if (!o) return;
	let s = Al(a, n, r.bounds);
	w(o, -s.x, -s.y), Pl(o, e.display, i), _(e, o.id), v(e, o, n, Bl(a, t));
}, Ul = (e, t, n, i) => {
	let { items: a } = e;
	if (t.targetId && f(a, t.targetId, t.itemId)) return;
	let o = Fl(a, t);
	if (o?.to && r(o.to)) Vl(e, t, o.to.id, n);
	else if (o && i) Hl(e, t, o.to?.id, i, n);
	else {
		Wc(e, t.itemId, t.targetId, t.edge);
		let r = o && s(a, t.itemId)?.item;
		r && Pl(r, e.display, n);
	}
}, Wl = "partial-panel-resolver", Gl = "lovelace", Kl = async (e, t) => {
	if (!e.get("ha-form")) {
		await e.whenDefined(Wl);
		try {
			let e = t(Wl), n = {
				component_name: Gl,
				url_path: Gl
			};
			await e._getRoutes?.({ [Gl]: n }).routes[Gl].load?.();
		} catch {}
	}
}, ql = {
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
	displays: {
		none: "Studio hat kein Display gefunden. Füge deins in Home Assistant hinzu. Displays in der Nähe erscheinen dort von selbst. Es steht hier, sobald Home Assistant es einmal erreicht hat.",
		openIntegrations: "Integrationen öffnen",
		loading: "Displays werden geladen…",
		loadFailed: "Home Assistant sagt Studio gerade nichts über die Displays. Studio fragt von selbst erneut.",
		unreadable: "Studio kann seine Datei mit den Einstellungen der Displays nicht lesen. Deshalb hält es keins aktuell, und hier lässt sich nichts ändern. Die Datei bleibt, wie sie ist. Stelle opendisplay_studio.schedules aus einem Backup wieder her und starte Home Assistant neu.",
		damaged: "Die gespeicherten Einstellungen dieses Displays sind unbrauchbar. Deshalb hält Studio es nicht aktuell. Wähle sie neu.",
		unreachable: "Gerade nicht erreichbar",
		power: {
			battery: "Batterie",
			external: "Kabel",
			unknown: "Stromquelle unbekannt"
		},
		dashboard: "Übliches Dashboard",
		choose: "Dashboard wählen",
		noneFits: "Noch passt kein Dashboard zu diesem Display. Erstelle eins dafür, markiere es als fertig und speichere es.",
		draft: (e) => `${e} (Entwurf)`,
		broken: (e) => `${e} (defekt)`,
		otherSize: (e) => `${e} (andere Größe)`,
		deleted: "Ein gelöschtes Dashboard",
		automatic: "Aktuell halten",
		lastUpdate: "Letzte Aktualisierung",
		never: "Noch keine von Studio",
		next: "Nächste Aktualisierung",
		whenNeeded: (e) => `Wenn sich im Dashboard etwas ändert. Längster Abstand: ${e}.`,
		more: "Mehr",
		shortest: "Kürzester Abstand",
		longest: "Längster Abstand",
		byDefault: (e) => `Standard (${e})`,
		intervalHelp: "Zwischen zwei Aktualisierungen wartet Studio mindestens den kürzesten Abstand. Nach dem längsten prüft es das Dashboard auch dann, wenn sich scheinbar nichts geändert hat. Dasselbe Bild wird nicht noch einmal gesendet.",
		batteryWarning: "Häufigere Aktualisierungen als alle 15 Minuten leeren die Batterie schneller.",
		maybeBatteryWarning: "Home Assistant weiß nicht, woher dieses Display seinen Strom hat. Eine Batterie wird schneller leer, wenn es häufiger als alle 15 Minuten aktualisiert wird.",
		quietHours: "Ruhezeit",
		quietFrom: "Von",
		quietTo: "Bis",
		quietHelp: "In dieser Zeit aktualisiert Studio das Display nicht von selbst. Was du oder eine Automation sendet, geht trotzdem hinaus.",
		quietSame: "Wähle ein Ende, das nicht dem Beginn gleicht.",
		studioOnly: "Nur Studio",
		studioOnlyHelp: "Diese Grenzen gelten nur für Studio. Andere Apps und Automationen, die ein Bild mit OpenDisplay senden, hält das nicht auf. Studio sendet spätestens nach dem längsten Abstand über deren Bild.",
		waiting: {
			other: (e) => `„${e}“ wartet auf dieses Display.`,
			at: (e) => `Etwa ${e}.`,
			minimum_interval: (e) => `Das Display wurde vor kurzem aktualisiert. Kürzester Abstand: ${e}.`,
			uploading: "Ein anderes Bild ist gerade auf dem Weg zum Display.",
			queued_picture: "Das Display schläft, und ein früher gesendetes Bild wartet darauf. Das geht zuerst.",
			automation: "Zuerst geht ein Bild, das eine Automation angefordert hat.",
			quiet_hours: "Das Display hat gerade Ruhezeit.",
			other_display: "Studio aktualisiert zuerst ein anderes Display.",
			retry: "Der letzte Versuch ist fehlgeschlagen. Studio versucht es erneut.",
			starting: "Home Assistant ist gerade gestartet. Studio wartet, bis alles da ist.",
			display_unavailable: "Home Assistant erreicht das Display nicht. Studio macht weiter, sobald es wieder da ist.",
			display_size: "Das Dashboard passt nicht mehr: Das Display wurde gedreht oder hat eine andere Größe. Ändere das Dashboard oder wähle ein anderes.",
			dashboard_missing: "Das Dashboard wurde gelöscht. Das Display behält sein Bild, bis du ein anderes wählst.",
			dashboard_draft: "Das Dashboard ist ein Entwurf. Markiere es als fertig und speichere es, dann macht Studio weiter.",
			dashboard_broken: "Das Dashboard ist defekt. In der Liste der Dashboards steht, was damit nicht stimmt.",
			unknown: "Eine Aktualisierung wartet."
		},
		failures: {
			display_unknown: "OpenDisplay kennt dieses Display nicht mehr.",
			display_unavailable: "Home Assistant erreicht das Display gerade nicht. Deshalb kann Studio nicht sagen, ob das Dashboard passt. Versuche es erneut, sobald es wieder da ist.",
			display_size: "Das Dashboard hat eine andere Größe als das Display. Wähle eins, das dafür gemacht ist.",
			dashboard_unknown: "Dieses Dashboard wurde gelöscht.",
			dashboard_draft: "Dieses Dashboard ist ein Entwurf. Markiere es zuerst als fertig.",
			dashboard_broken: "Dieses Dashboard ist defekt und kann nicht gezeigt werden.",
			invalid_schedule: "Diese Einstellungen passen nicht zusammen. Es wurde nichts geändert.",
			save_unconfirmed: "Studio konnte nicht prüfen, ob das gespeichert wurde. Lade die Seite neu, um zu sehen, was gespeichert ist."
		},
		changeFailed: "Die Einstellungen des Displays konnten nicht geändert werden",
		noAnswer: "Es kam keine Antwort. Deshalb weiß Studio nicht, ob das gespeichert wurde. Sobald Home Assistant wieder da ist, steht in den Einstellungen unter Displays, was gespeichert ist.",
		offer: {
			keep: (e) => `${e} mit diesem Dashboard aktuell halten`,
			ask: "Studio kann dieses Dashboard erneut senden, sobald sich darin etwas ändert.",
			returns: (e, t) => `${e} wird mit „${t}“ aktuell gehalten. Das kommt bei der nächsten Aktualisierung zurück.`,
			kept: (e) => `Studio hält ${e} jetzt mit diesem Dashboard aktuell. Ändern kannst du das in den Einstellungen unter Displays.`
		},
		guide: {
			willKeep: (e) => `Wenn du es sendest, hält Studio ${e} damit auch aktuell: Es sendet das Dashboard erneut, wenn sich darin etwas ändert.`,
			replaces: (e, t) => `Das übliche Dashboard von ${e} ist „${t}“. Dieses hier tritt an seine Stelle.`,
			mayReplace: (e) => `Wenn ${e} ein anderes übliches Dashboard hat, tritt dieses hier an seine Stelle.`,
			kept: (e) => `Studio hält ${e} mit diesem Dashboard aktuell. Ändern kannst du das in den Einstellungen unter Displays.`,
			notKept: (e, t) => `Studio hält ${e} noch nicht mit diesem Dashboard aktuell. ${t}`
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
		automaticLayout: "Dieses Element ist in einer automatischen Anordnung. Platz und Größe änderst du im Tab YAML.",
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
			row: "einer Zeile",
			column: "einer Spalte",
			grid: "einem Raster",
			masonry: "einem Masonry-Layout"
		}[t] ?? t} sein.`,
		refusedBecause: (e, t) => e === "type" ? "Dieser Typ braucht einen festen Platz." : e === "rotation" ? "Das Element ist gedreht." : e === "visible" ? "Seine Sichtbarkeit ist kein einzelner Ausdruck." : `Ein Ausdruck bestimmt den Wert von ${t}.`,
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
		placedByContainer: "Der Container bestimmt den Platz. Um die Reihenfolge zu ändern, zieh das Element in der Struktur, oder wähle es auf der Arbeitsfläche aus und drücke eine Pfeiltaste.",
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
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, es werden Daten von ${oo(n, "de")} gezeigt`,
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
		subtitle: "Displays, Schriftarten, Widgets und ein Blick auf Ihre Dashboards",
		open: "Einstellungen öffnen",
		back: "Zurück zu den Dashboards",
		sections: "Bereiche der Einstellungen",
		tabs: {
			overview: "Übersicht",
			displays: "Displays",
			fonts: "Schriftarten",
			widgets: "Widgets"
		},
		soon: "Demnächst",
		about: {
			overview: "Ein Blick auf das, was Sie bisher gebaut haben.",
			displays: "Deine Displays und das Dashboard, das Studio auf jedem aktuell hält. Studio sendet es erneut, wenn sich darin etwas ändert. Änderungen werden hier sofort gespeichert.",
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
}, Jl = (e, t, n, r) => {
	if (e === 1) return t;
	let i = e % 10, a = e % 100;
	return i >= 2 && i <= 4 && (a < 12 || a > 14) ? n : r;
}, Yl = {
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
		deleteElementsTitle: (e) => `Usunąć ${e} ${Jl(e, "element", "elementy", "elementów")}?`,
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
	displays: {
		none: "Studio nie znalazło wyświetlacza. Dodaj swój w Home Assistant, gdzie wyświetlacze w pobliżu pojawiają się same. Będzie tutaj, gdy tylko Home Assistant raz się z nim połączy.",
		openIntegrations: "Otwórz integracje",
		loading: "Wczytywanie wyświetlaczy…",
		loadFailed: "Home Assistant nie podaje teraz Studio informacji o wyświetlaczach. Studio zapyta ponownie samo.",
		unreadable: "Studio nie może odczytać swojego pliku z ustawieniami wyświetlaczy. Dlatego żadnego nie aktualizuje i niczego nie można tu zmienić. Plik pozostaje bez zmian. Przywróć opendisplay_studio.schedules z kopii zapasowej i uruchom ponownie Home Assistant.",
		damaged: "Zapisanych ustawień tego wyświetlacza nie da się użyć, dlatego Studio go nie aktualizuje. Wybierz je ponownie.",
		unreachable: "Teraz bez połączenia",
		power: {
			battery: "Bateria",
			external: "Kabel",
			unknown: "Nieznane źródło zasilania"
		},
		dashboard: "Stały dashboard",
		choose: "Wybierz dashboard",
		noneFits: "Żaden dashboard nie pasuje jeszcze do tego wyświetlacza. Utwórz dla niego dashboard, ustaw go jako gotowy i zapisz.",
		draft: (e) => `${e} (szkic)`,
		broken: (e) => `${e} (uszkodzony)`,
		otherSize: (e) => `${e} (inny rozmiar)`,
		deleted: "Usunięty dashboard",
		automatic: "Aktualizuj automatycznie",
		lastUpdate: "Ostatnia aktualizacja",
		never: "Jeszcze żadnej ze Studio",
		next: "Następna aktualizacja",
		whenNeeded: (e) => `Gdy coś się zmieni na dashboardzie. Najdłuższy odstęp: ${e}.`,
		more: "Więcej",
		shortest: "Najkrótszy odstęp",
		longest: "Najdłuższy odstęp",
		byDefault: (e) => `Domyślnie (${e})`,
		intervalHelp: "Między dwiema aktualizacjami Studio czeka co najmniej najkrótszy odstęp. Po najdłuższym sprawdza dashboard, nawet jeśli wydaje się, że nic się nie zmieniło. Ten sam obraz nie jest wysyłany ponownie.",
		batteryWarning: "Aktualizacje częstsze niż co 15 minut szybciej wyczerpują baterię.",
		maybeBatteryWarning: "Home Assistant nie wie, skąd ten wyświetlacz ma zasilanie. Jeśli z baterii, aktualizacje częstsze niż co 15 minut szybciej ją wyczerpią.",
		quietHours: "Cicha pora",
		quietFrom: "Od",
		quietTo: "Do",
		quietHelp: "W tym czasie Studio samo nie aktualizuje wyświetlacza. To, co wyślesz Ty lub automatyzacja, i tak zostanie wysłane.",
		quietSame: "Wybierz koniec inny niż początek.",
		studioOnly: "Tylko Studio",
		studioOnlyHelp: "Te ograniczenia dotyczą tylko Studio. Nie wstrzymują innych aplikacji i automatyzacji, które wysyłają obraz przez OpenDisplay. Najpóźniej po najdłuższym odstępie Studio zastąpi ich obraz swoim.",
		waiting: {
			other: (e) => `„${e}” czeka na ten wyświetlacz.`,
			at: (e) => `Około ${e}.`,
			minimum_interval: (e) => `Wyświetlacz był niedawno aktualizowany. Najkrótszy odstęp: ${e}.`,
			uploading: "Inny obraz jest właśnie w drodze na wyświetlacz.",
			queued_picture: "Wyświetlacz śpi, a czeka na niego obraz wysłany wcześniej. Ten trafi tam najpierw.",
			automation: "Najpierw trafi tam obraz zlecony przez automatyzację.",
			quiet_hours: "Na wyświetlaczu trwa cicha pora.",
			other_display: "Studio najpierw aktualizuje inny wyświetlacz.",
			retry: "Ostatnia próba się nie powiodła. Studio spróbuje ponownie.",
			starting: "Home Assistant dopiero się uruchomił. Studio czeka, aż wszystko będzie gotowe.",
			display_unavailable: "Home Assistant nie ma połączenia z wyświetlaczem. Studio wznowi aktualizacje, gdy połączenie wróci.",
			display_size: "Dashboard już nie pasuje: wyświetlacz został obrócony lub ma inny rozmiar. Zmień dashboard albo wybierz inny.",
			dashboard_missing: "Dashboard został usunięty. Wyświetlacz zachowa swój obraz, dopóki nie wybierzesz innego.",
			dashboard_draft: "Dashboard jest szkicem. Ustaw go jako gotowy i zapisz, a Studio wznowi aktualizacje.",
			dashboard_broken: "Dashboard jest uszkodzony. Na liście dashboardów jest napisane, co jest nie tak.",
			unknown: "Aktualizacja czeka."
		},
		failures: {
			display_unknown: "OpenDisplay nie zna już tego wyświetlacza.",
			display_unavailable: "Home Assistant nie ma teraz połączenia z wyświetlaczem, więc Studio nie wie, czy dashboard pasuje. Spróbuj ponownie, gdy połączenie wróci.",
			display_size: "Dashboard ma inny rozmiar niż wyświetlacz. Wybierz taki, który jest dla niego zrobiony.",
			dashboard_unknown: "Ten dashboard został usunięty.",
			dashboard_draft: "Ten dashboard jest szkicem. Najpierw ustaw go jako gotowy.",
			dashboard_broken: "Ten dashboard jest uszkodzony i nie można go pokazać.",
			invalid_schedule: "Te ustawienia do siebie nie pasują. Nic nie zostało zmienione.",
			save_unconfirmed: "Studio nie mogło sprawdzić, czy to zostało zapisane. Odśwież stronę, aby zobaczyć, co jest zapisane."
		},
		changeFailed: "Nie udało się zmienić ustawień wyświetlacza",
		noAnswer: "Nie było odpowiedzi, więc Studio nie wie, czy to zostało zapisane. Gdy Home Assistant znów będzie dostępny, zobaczysz to w ustawieniach, w części Wyświetlacze.",
		offer: {
			keep: (e) => `Aktualizuj ${e} tym dashboardem`,
			ask: "Studio może wysyłać ten dashboard ponownie, gdy coś się na nim zmieni.",
			returns: (e, t) => `Stały dashboard dla ${e} to „${t}”. Wróci przy następnej aktualizacji.`,
			kept: (e) => `Studio aktualizuje teraz ${e} tym dashboardem. Możesz to zmienić w ustawieniach, w części Wyświetlacze.`
		},
		guide: {
			willKeep: (e) => `Gdy go wyślesz, Studio będzie też aktualizować ${e}: wyśle dashboard ponownie, gdy coś się na nim zmieni.`,
			replaces: (e, t) => `Stały dashboard dla ${e} to „${t}”. Ten zajmie jego miejsce.`,
			mayReplace: (e) => `Jeśli ${e} ma inny stały dashboard, ten zajmie jego miejsce.`,
			kept: (e) => `Studio aktualizuje ${e} tym dashboardem. Możesz to zmienić w ustawieniach, w części Wyświetlacze.`,
			notKept: (e, t) => `Studio nie aktualizuje jeszcze ${e} tym dashboardem. ${t}`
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
		count: (e) => `${e} ${Jl(e, "dashboard", "dashboardy", "dashboardów")}`,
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
			count: (e) => `${e} ${Jl(e, "uszkodzony", "uszkodzone", "uszkodzonych")}`,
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
		widgetErrors: (e) => `Nie udało się załadować ${e} ${Jl(e, "pakietu", "pakietów", "pakietów")} widżetów`,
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
		pasteFailed: "Nie udało się wkleić elementów",
		root: (e) => `Główny poziom (${e} ${Jl(e, "widget", "widgety", "widgetów")})`,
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
		selectedElements: (e) => `${e} ${Jl(e, "element", "elementy", "elementów")}`,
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
		automaticLayout: "Ten element jest w automatycznym układzie. Miejsce i rozmiar zmienisz w karcie YAML.",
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
			row: "wierszu",
			column: "kolumnie",
			grid: "siatce",
			masonry: "układzie masonry"
		}[t] ?? t}.`,
		refusedBecause: (e, t) => e === "type" ? "Ten typ potrzebuje stałego miejsca." : e === "rotation" ? "Element jest obrócony." : e === "visible" ? "Jego widoczność nie jest pojedynczym wyrażeniem." : `Wyrażenie ustala wartość pola ${t}.`,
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
		placedByContainer: "O miejscu decyduje kontener. Żeby zmienić kolejność, przeciągnij element w strukturze albo zaznacz go na obszarze roboczym i naciśnij klawisz strzałki.",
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
		replaceColumns: (e) => `Użyj ${e} ${Jl(e, "kolumny", "równych kolumn", "równych kolumn")}`,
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
		layers: (e) => `${e} ${Jl(e, "warstwa", "warstwy", "warstw")}`,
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
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, pokazano dane odczytane ${oo(n, "pl")}`,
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
		subtitle: "Wyświetlacze, czcionki, widgety i przegląd Twoich dashboardów",
		open: "Otwórz ustawienia",
		back: "Wróć do dashboardów",
		sections: "Sekcje ustawień",
		tabs: {
			overview: "Przegląd",
			displays: "Wyświetlacze",
			fonts: "Czcionki",
			widgets: "Widgety"
		},
		soon: "Wkrótce",
		about: {
			overview: "Rzut oka na to, co już zbudowano.",
			displays: "Twoje wyświetlacze i dashboard, który Studio na każdym z nich aktualizuje. Studio wysyła go ponownie, gdy coś się na nim zmieni. Zmiany tutaj są zapisywane od razu.",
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
		leftOutTitle: (e) => `${e} ${Jl(e, "widżet się nie mieści", "widżety się nie mieszczą", "widżetów się nie mieści")}`,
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
		regionCount: (e) => `${e} ${Jl(e, "region", "regiony", "regionów")}`,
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
}, Xl = "en", Zl = {
	de: ql,
	pl: Yl
}, Ql = (e) => typeof e == "object" && !!e, $l = (e, t) => {
	for (let [n, r] of Object.entries(t)) {
		let t = e[n];
		Ql(r) && Ql(t) ? $l(t, r) : e[n] = r;
	}
}, eu = (e) => Object.fromEntries(Object.entries(e).map(([e, t]) => [e, Ql(t) ? eu(t) : t])), tu = eu(A), nu = (e) => e.split("-", 1)[0]?.toLowerCase() || Xl, ru = (e) => {
	$l(A, tu);
	let t = Zl[nu(e)];
	t && $l(A, t);
}, iu = "container", au = () => ({
	fill: "white",
	outline: "black",
	width: 1,
	radius: 0
}), ou = (e, t, n) => ({
	id: Mc(),
	name: Ac(l(e.items), iu),
	kind: "container",
	locked: !1,
	hidden: !1,
	x: Math.round(t - 50),
	y: Math.round(n - 50),
	width: 100,
	height: 100,
	grouped: !1,
	background: au(),
	children: []
}), su = (e) => {
	let t = Math.min(...e.map((e) => e.x)), n = Math.min(...e.map((e) => e.y)), r = Math.max(...e.map((e) => e.x + e.width)), i = Math.max(...e.map((e) => e.y + e.height));
	return {
		x: t,
		y: n,
		width: r - t,
		height: i - n
	};
}, cu = (e, n) => {
	if (!y(e.items, n)) return !1;
	let [i] = n, a = i ? s(e.items, i)?.item : void 0;
	return n.length === 1 && a && t(a) ? !a.grouped && !r(a) : n.every((t) => !s(e.items, t)?.item.locked);
}, lu = (e, n) => {
	let r = s(e.items, n)?.item;
	return r !== void 0 && t(r) && r.grouped;
}, uu = (e, n, r = () => void 0) => {
	if (!cu(e, n)) return;
	let [i] = n, a = i ? s(e.items, i)?.item : void 0;
	if (n.length === 1 && a && t(a)) return a.savedBackground = a.background, a.grouped = !0, a.background = null, a.id;
	let o = ee(e.items, n), c = o.flatMap((t) => s(e.items, t)?.item ?? []), u = su(c.map((e) => C(e, r(e)))), d = s(e.items, o[0] ?? ""), f = s(e.items, o[o.length - 1] ?? "");
	if (!d || !f) return;
	let p = d.siblings, m = f.index - (c.length - 1), h = {
		id: Mc(),
		name: Ac(l(e.items), iu),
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
}, du = (e, n) => {
	let r = s(e.items, n);
	if (!r || !t(r.item) || !r.item.grouped) return [];
	let i = r.item;
	if (i.savedBackground !== void 0) return i.background = i.savedBackground, i.grouped = !1, delete i.savedBackground, [i.id];
	for (let e of i.children) w(e, i.x, i.y);
	return r.siblings.splice(r.index, 1, ...i.children), i.children.map((e) => e.id);
}, fu = w, pu = (e, n, r) => {
	let i = r ? s(e.items, r) : void 0;
	if (!i || !t(i.item)) {
		e.items.push(n);
		return;
	}
	fu(n, -(i.offset.x + i.item.x), -(i.offset.y + i.item.y)), i.item.children.push(n);
}, mu = (e, t, n) => {
	let r = s(e.items, t);
	if (!r || r.parent?.id === n) return;
	let i = n === void 0 ? hu(e, t) : gu(e, t, n);
	if (g(e, t, n, fu), !i) return;
	let a = s(e.items, t), o = s(e.items, i.id);
	if (!a || !o || a.siblings !== o.siblings) return;
	a.siblings.splice(a.index, 1);
	let c = s(e.items, i.id);
	c?.siblings.splice((c?.index ?? 0) + 1, 0, a.item);
}, hu = (e, t) => {
	let n = d(e.items, t);
	return n[n.length - 1];
}, gu = (e, t, n) => {
	let r = d(e.items, t), i = r.findIndex((e) => e.id === n);
	return i > 0 ? r[i - 1] : void 0;
}, _u = (e, n, r) => {
	let i = s(e.items, n)?.item;
	i && t(i) && !i.grouped && !i.locked && (i.background = r);
}, vu = 32, yu = 256, bu = () => {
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
			max: vu,
			default: 1
		},
		{
			key: "radius",
			label: e.backgroundRadius,
			shape: "number",
			section: "appearance",
			unit: "px",
			min: 0,
			max: yu,
			default: 0
		}
	];
}, xu = (e) => {
	let t = e.background ?? au();
	return {
		enabled: e.background !== null,
		fill: t.fill,
		outline: t.outline,
		width: t.width,
		radius: t.radius
	};
}, Su = (e, t, n) => typeof e != "number" || !Number.isFinite(e) ? t : Math.min(n, Math.max(0, Math.round(e))), Cu = (e) => {
	if (e.enabled !== !0) return null;
	let t = au(), n = "fill" in e ? e.fill : t.fill;
	return {
		fill: typeof n == "string" ? n : null,
		outline: typeof e.outline == "string" ? e.outline : t.outline,
		width: Su(e.width, t.width, vu),
		radius: Su(e.radius, t.radius, yu)
	};
}, wu = (e, t) => ee(e.items, t).filter((n) => !d(e.items, n).some((e) => t.includes(e.id))), Tu = (e, t) => {
	let n = wu(e, t), r = n.flatMap((t) => {
		let n = s(e.items, t);
		if (!n) return [];
		let r = structuredClone(n.item);
		return Dl(e.items, t) || w(r, n.offset.x, n.offset.y), [r];
	});
	return Ol(e.items, n) ? {
		items: r,
		source: structuredClone(e)
	} : { items: r };
}, Eu = ({ items: e, source: t }, n) => ({ items: t ? e.flatMap(({ id: e }) => jl(t.items, e, n) ?? []) : e }), Du = (e, n) => {
	if (e.id = Mc(), e.name = Ac(n, kc(e)), n.push(e), t(e)) for (let t of e.children) Du(t, n);
}, Ou = (e, t) => {
	let n = t.at(-1), r = n ? s(e.items, n) : void 0;
	return r ? r.item.kind === "container" && !r.item.grouped ? { parentId: r.item.id } : {
		parentId: r.parent?.id,
		afterId: r.item.id
	} : {};
}, ku = (e, n) => {
	let r = n ? s(e.items, n)?.item : void 0;
	return r && t(r) ? r.children : e.items;
}, Au = (e, { afterId: t }) => {
	let n = e.findIndex(({ id: e }) => e === t);
	return n >= 0 ? n + 1 : e.length;
}, ju = (e, t, { parentId: n }) => {
	if (!n) return t.source !== void 0;
	let i = s(e.items, n)?.item;
	return i && r(i) ? !1 : t.source !== void 0 || Ol(e.items, [n]);
}, Mu = (e) => e.items.length > 0 ? su(e.items.map((e) => C(e))) : void 0, Nu = (e, t, n, r, i, a = {}) => {
	let o = Mu(t);
	if (!o) return [];
	let s = "anchor" in r ? {
		x: r.anchor.x - o.x,
		y: r.anchor.y - o.y
	} : r.delta, c = Al(e.items, n.parentId, a), u = l(e.items), d = t.items.map((t) => {
		let n = structuredClone(t);
		return w(n, s.x - c.x, s.y - c.y), Pl(n, e.display, i), Du(n, u), n;
	}), f = ku(e, n.parentId);
	return f.splice(Au(f, n), 0, ...d), d.map(({ id: e }) => e);
}, Pu = (e, { items: t, source: n }, r, i) => {
	if (!r.parentId) return [];
	let a = l(e.items), o = t.map((e) => {
		let t = structuredClone(e);
		return Du(t, a), {
			item: t,
			hasSize: n !== void 0 && Dl(n.items, e.id)
		};
	}), s = Au(ku(e, r.parentId), r);
	return wl(e, o, r.parentId, s, i) ? [] : o.map(({ item: e }) => e.id);
}, Fu = (e, t, n) => {
	let r = l(e.items);
	return wu(e, t).flatMap((t) => {
		let i = s(e.items, t);
		if (!i) return [];
		let a = structuredClone(i.item);
		return Dl(e.items, t) || (w(a, 8, 8), Pl(a, e.display, n)), Du(a, r), i.siblings.splice(i.siblings.indexOf(i.item) + 1, 0, a), [a.id];
	});
}, Iu = (e, t, n, r, i, a) => {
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
}, Lu = 180, Ru = 360, zu = (e) => e.type !== "debug_grid", Bu = (e) => e.kind !== "primitive" || !zu(e.primitive) ? 0 : e.primitive.rotation ?? 0, Vu = (e) => ({
	x: e.x + e.width / 2,
	y: e.y + e.height / 2
}), Hu = (e, t) => {
	let n = Vu(e);
	if (!t) return n;
	let r = Vu(t.box);
	return {
		x: n.x + t.pivot.x - r.x,
		y: n.y + t.pivot.y - r.y
	};
}, Uu = (e, t) => ({
	x: e.width > 0 ? (t.x - e.x) / e.width * 100 : 50,
	y: e.height > 0 ? (t.y - e.y) / e.height * 100 : 50
}), Wu = (e) => {
	let t = ((e + Lu) % Ru + Ru) % Ru - Lu;
	return t === -180 ? Lu : t;
}, Gu = (e, t) => Math.atan2(t.y - e.y, t.x - e.x) * Lu / Math.PI, Ku = (e, t, n, r, i) => {
	let a = e + Gu(t, r) - Gu(t, n);
	return Wu(i ? Math.round(a / 15) * 15 : Math.round(a));
}, qu = (e) => e === 0 ? null : e, Ju = (e, t) => zu(e.primitive) ? {
	...e,
	primitive: {
		...e.primitive,
		rotation: qu(t)
	}
} : e, Yu = {
	position: [],
	handles: [],
	scalingBlockedBy: []
}, Xu = (e, t, n) => {
	let r = e.primitive;
	if (!et(r)) return t;
	let i = t === "x" ? r.x_start > r.x_end : r.y_start > r.y_end;
	return `${t}_${(n === "start" ? !i : i) ? "start" : "end"}`;
}, Zu = (e, t) => [
	...t.includes("w") ? [Xu(e, "x", "start")] : [],
	...t.includes("e") ? [Xu(e, "x", "end")] : [],
	...t.includes("n") ? [Xu(e, "y", "start")] : [],
	...t.includes("s") ? [Xu(e, "y", "end")] : []
], Qu = (e) => e.geometry === "box" || e.geometry === "line", $u = (e, t) => {
	let n = new Set(Object.keys(e.expressions ?? {}));
	n.delete(Pe);
	let r = t.fields.filter((e) => e.section === "layout" && e.key !== "rotation" && n.has(e.key)), i = t.fields.filter((e) => e.shape === "points" && n.has(e.key)), a = [...r.filter((e) => e.shape === "coordinate"), ...i].map((e) => e.key);
	return Qu(t) ? {
		position: a,
		handles: He.filter((t) => Zu(e, t).some((e) => n.has(e))),
		scalingBlockedBy: []
	} : {
		position: a,
		handles: r.some((e) => e.shape !== "coordinate") || i.length > 0 ? [...He] : [],
		scalingBlockedBy: []
	};
}, ed = (e, t) => {
	let n = nd(e, t);
	return n.position.length > 0 || n.handles.length > 0;
}, td = (e, n) => {
	let r = l(e.children).filter((e) => !t(e) && ed(e, n));
	return {
		position: [],
		handles: r.length > 0 ? [...He] : [],
		scalingBlockedBy: r.map((e) => e.name)
	};
}, nd = (e, t) => {
	if (e.kind === "container") return e.grouped ? td(e, t) : Yu;
	if (e.kind !== "primitive") return Yu;
	let n = No(e, t);
	return n ? $u(e, n) : Yu;
}, rd = .25, id = .95, ad = 32, od = 1.2, sd = {
	zoom: 1,
	panX: 0,
	panY: 0
}, cd = (e, t) => ({
	...e,
	zoom: S(t, rd, 5)
}), ld = (e, t, n) => {
	let r = S(e.zoom * t, rd, 5), i = r / e.zoom;
	return {
		zoom: r,
		panX: n.x - i * (n.x - e.panX),
		panY: n.y - i * (n.y - e.panY)
	};
}, ud = (e, t) => ld(e, t === 1 ? od : 1 / od, {
	x: 0,
	y: 0
}), dd = (e, t, n) => ({
	...e,
	panX: e.panX + t,
	panY: e.panY + n
}), fd = (e, t) => ({
	zoom: S(id * Math.min((e.width - ad) / t.width, (e.height - ad) / t.height), rd, 5),
	panX: 0,
	panY: 0
}), pd = (e, t) => Math.abs(e.zoom - t.zoom) < .005 && Math.abs(e.panX - t.panX) < 1 && Math.abs(e.panY - t.panY) < 1, md = (e, t, n) => {
	let r = fd(t, n);
	return pd(e, r) ? sd : r;
}, hd = 16, gd = 800, _d = (e, t) => t === 1 ? e * hd : t === 2 ? e * gd : e, vd = .0032, yd = 120, bd = 1.2, xd = (e) => Math.exp(-e * vd * (1 + Math.min(bd, Math.abs(e) / yd))), Sd = (e, t, n, r = !0) => {
	let i = _d(t.deltaY, t.deltaMode ?? 0);
	return t.ctrlKey || t.metaKey || !r ? ld(e, xd(i), n) : dd(e, -_d(t.deltaX, t.deltaMode ?? 0), -i);
}, Cd = 6e4, wd = (e) => e.split(".", 1)[0] ?? "", Td = (e, t) => [.../* @__PURE__ */ new Set([...Object.keys(e), ...Object.keys(t)])].filter((n) => e[n] !== t[n]), Ed = (e, t, n) => {
	if (!t || !n || t === n) return !1;
	let r = Td(t, n);
	return e.allStates ? r.length > 0 : r.some((t) => e.entities.includes(t) || e.domains.includes(wd(t)));
}, Dd = globalThis, Od = Dd.ShadowRoot && (Dd.ShadyCSS === void 0 || Dd.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, kd = Symbol(), Ad = /* @__PURE__ */ new WeakMap(), jd = class {
	constructor(e, t, n) {
		if (this._$cssResult$ = !0, n !== kd) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, t = this.t;
		if (Od && e === void 0) {
			let n = t !== void 0 && t.length === 1;
			n && (e = Ad.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && Ad.set(t, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, Md = (e) => new jd(typeof e == "string" ? e : e + "", void 0, kd), N = (e, ...t) => new jd(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, kd), Nd = (e, t) => {
	if (Od) e.adoptedStyleSheets = t.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let n of t) {
		let t = document.createElement("style"), r = Dd.litNonce;
		r !== void 0 && t.setAttribute("nonce", r), t.textContent = n.cssText, e.appendChild(t);
	}
}, Pd = Od ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return Md(t);
})(e) : e, { is: Fd, defineProperty: Id, getOwnPropertyDescriptor: Ld, getOwnPropertyNames: Rd, getOwnPropertySymbols: zd, getPrototypeOf: Bd } = Object, Vd = globalThis, Hd = Vd.trustedTypes, Ud = Hd ? Hd.emptyScript : "", Wd = Vd.reactiveElementPolyfillSupport, Gd = (e, t) => e, Kd = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? Ud : null;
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
}, qd = (e, t) => !Fd(e, t), Jd = {
	attribute: !0,
	type: String,
	converter: Kd,
	reflect: !1,
	useDefault: !1,
	hasChanged: qd
};
Symbol.metadata ??= Symbol("metadata"), Vd.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var Yd = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = Jd) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && Id(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = Ld(this.prototype, e) ?? {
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
		return this.elementProperties.get(e) ?? Jd;
	}
	static _$Ei() {
		if (this.hasOwnProperty(Gd("elementProperties"))) return;
		let e = Bd(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(Gd("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(Gd("properties"))) {
			let e = this.properties, t = [...Rd(e), ...zd(e)];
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
			for (let e of n) t.unshift(Pd(e));
		} else e !== void 0 && t.push(Pd(e));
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
		return Nd(e, this.constructor.elementStyles), e;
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
			let i = (n.converter?.toAttribute === void 0 ? Kd : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? Kd : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? qd)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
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
Yd.elementStyles = [], Yd.shadowRootOptions = { mode: "open" }, Yd[Gd("elementProperties")] = /* @__PURE__ */ new Map(), Yd[Gd("finalized")] = /* @__PURE__ */ new Map(), Wd?.({ ReactiveElement: Yd }), (Vd.reactiveElementVersions ??= []).push("2.1.2");
//#endregion
//#region node_modules/lit-html/lit-html.js
var Xd = globalThis, Zd = (e) => e, Qd = Xd.trustedTypes, $d = Qd ? Qd.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, ef = "$lit$", tf = `lit$${Math.random().toFixed(9).slice(2)}$`, nf = "?" + tf, rf = `<${nf}>`, af = document, of = () => af.createComment(""), sf = (e) => e === null || typeof e != "object" && typeof e != "function", cf = Array.isArray, lf = (e) => cf(e) || typeof e?.[Symbol.iterator] == "function", uf = "[ 	\n\f\r]", df = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ff = /-->/g, pf = />/g, mf = RegExp(`>|${uf}(?:([^\\s"'>=/]+)(${uf}*=${uf}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), hf = /'/g, gf = /"/g, _f = /^(?:script|style|textarea|title)$/i, vf = (e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}), P = vf(1), yf = vf(2), bf = Symbol.for("lit-noChange"), F = Symbol.for("lit-nothing"), xf = /* @__PURE__ */ new WeakMap(), Sf = af.createTreeWalker(af, 129);
function Cf(e, t) {
	if (!cf(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return $d === void 0 ? t : $d.createHTML(t);
}
var wf = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = df;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === df ? c[1] === "!--" ? o = ff : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = mf) : (_f.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = mf) : o = pf : o === mf ? c[0] === ">" ? (o = i ?? df, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? mf : c[3] === "\"" ? gf : hf) : o === gf || o === hf ? o = mf : o === ff || o === pf ? o = df : (o = mf, i = void 0);
		let d = o === mf && e[t + 1].startsWith("/>") ? " " : "";
		a += o === df ? n + rf : l >= 0 ? (r.push(s), n.slice(0, l) + ef + n.slice(l) + tf + d) : n + tf + (l === -2 ? t : d);
	}
	return [Cf(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, Tf = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = wf(t, n);
		if (this.el = e.createElement(l, r), Sf.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = Sf.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(ef)) {
					let t = u[o++], n = i.getAttribute(e).split(tf), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Af : r[1] === "?" ? jf : r[1] === "@" ? Mf : kf
					}), i.removeAttribute(e);
				} else e.startsWith(tf) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (_f.test(i.tagName)) {
					let e = i.textContent.split(tf), t = e.length - 1;
					if (t > 0) {
						i.textContent = Qd ? Qd.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], of()), Sf.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], of());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === nf) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(tf, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += tf.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = af.createElement("template");
		return n.innerHTML = e, n;
	}
};
function Ef(e, t, n = e, r) {
	if (t === bf) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = sf(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = Ef(e, i._$AS(e, t.values), i, r)), t;
}
var Df = class {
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
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? af).importNode(t, !0);
		Sf.currentNode = r;
		let i = Sf.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new Of(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Nf(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = Sf.nextNode(), a++);
		}
		return Sf.currentNode = af, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, Of = class e {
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
		e = Ef(this, e, t), sf(e) ? e === F || e == null || e === "" ? (this._$AH !== F && this._$AR(), this._$AH = F) : e !== this._$AH && e !== bf && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? lf(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== F && sf(this._$AH) ? this._$AA.nextSibling.data = e : this.T(af.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = Tf.createElement(Cf(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new Df(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = xf.get(e.strings);
		return t === void 0 && xf.set(e.strings, t = new Tf(e)), t;
	}
	k(t) {
		cf(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(of()), this.O(of()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = Zd(e).nextSibling;
			Zd(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, kf = class {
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
		if (i === void 0) e = Ef(this, e, t, 0), a = !sf(e) || e !== this._$AH && e !== bf, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = Ef(this, r[n + o], t, o), s === bf && (s = this._$AH[o]), a ||= !sf(s) || s !== this._$AH[o], s === F ? e = F : e !== F && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === F ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Af = class extends kf {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === F ? void 0 : e;
	}
}, jf = class extends kf {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== F);
	}
}, Mf = class extends kf {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = Ef(this, e, t, 0) ?? F) === bf) return;
		let n = this._$AH, r = e === F && n !== F || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== F && (n === F || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Nf = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		Ef(this, e);
	}
}, Pf = {
	M: ef,
	P: tf,
	A: nf,
	C: 1,
	L: wf,
	R: Df,
	D: lf,
	V: Ef,
	I: Of,
	H: kf,
	N: jf,
	U: Mf,
	B: Af,
	F: Nf
}, Ff = Xd.litHtmlPolyfillSupport;
Ff?.(Tf, Of), (Xd.litHtmlVersions ??= []).push("3.3.3");
var If = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new Of(t.insertBefore(of(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, Lf = globalThis, I = class extends Yd {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = If(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return bf;
	}
};
I._$litElement$ = !0, I.finalized = !0, Lf.litElementHydrateSupport?.({ LitElement: I });
var Rf = Lf.litElementPolyfillSupport;
Rf?.({ LitElement: I }), (Lf.litElementVersions ??= []).push("4.2.2");
//#endregion
//#region node_modules/@lit/reactive-element/decorators/custom-element.js
var L = (e) => (t, n) => {
	n === void 0 ? customElements.define(e, t) : n.addInitializer(() => {
		customElements.define(e, t);
	});
}, zf = {
	attribute: !0,
	type: String,
	converter: Kd,
	reflect: !1,
	hasChanged: qd
}, Bf = (e = zf, t, n) => {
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
	return (t, n) => typeof n == "object" ? Bf(e, t, n) : ((e, t, n) => {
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
var Vf = (e, t, n) => (n.configurable = !0, n.enumerable = !0, Reflect.decorate && typeof t != "object" && Object.defineProperty(e, t, n), n);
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
			return Vf(n, r, { get() {
				let n = e.call(this);
				return n === void 0 && (n = a(this), (n !== null || this.hasUpdated) && t.call(this, n)), n;
			} });
		}
		return Vf(n, r, { get() {
			return a(this);
		} });
	};
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/query-all.js
var Hf;
function Uf(e) {
	return (t, n) => Vf(t, n, { get() {
		return (this.renderRoot ?? (Hf ??= document.createDocumentFragment())).querySelectorAll(e);
	} });
}
//#endregion
//#region node_modules/lit-html/directive.js
var Wf = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
}, Gf = (e) => (...t) => ({
	_$litDirective$: e,
	values: t
}), Kf = class {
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
}, qf = "important", Jf = " !" + qf, V = Gf(class extends Kf {
	constructor(e) {
		if (super(e), e.type !== Wf.ATTRIBUTE || e.name !== "style" || e.strings?.length > 2) throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.");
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
				let t = typeof r == "string" && r.endsWith(Jf);
				e.includes("-") || t ? n.setProperty(e, t ? r.slice(0, -11) : r, t ? qf : "") : n[e] = r;
			}
		}
		return bf;
	}
}), Yf = {
	align: {
		selection: 2,
		parent: 1
	},
	distribute: {
		selection: 3,
		parent: 2
	}
}, Xf = (e, t) => t === 1 ? "parent" : e, Zf = {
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
}, Qf = (e, t) => t === "x" ? e.x : e.y, $f = (e, t) => t === "x" ? e.width : e.height, ep = (e, t) => Qf(e, t) + $f(e, t), tp = (e, t, n) => ({
	id: e,
	dx: t === "x" ? n : 0,
	dy: t === "y" ? n : 0
}), np = (e, t) => {
	let { parent: n, offset: r } = t;
	return n ? {
		x: r.x,
		y: r.y,
		width: n.width,
		height: n.height
	} : an(e);
}, rp = (e, t, n) => {
	let r = new Set(t);
	return [...r].flatMap((t) => {
		let i = s(e.items, t);
		return !i || i.item.locked || !n.movable(i.item) || ip(e, t, r) ? [] : [{
			id: t,
			box: p(C(i.item, n.measure(i.item)), i.offset),
			area: np(e, i)
		}];
	});
}, ip = (e, t, n) => {
	let r = s(e.items, t)?.parent;
	for (; r;) {
		if (n.has(r.id)) return !0;
		r = s(e.items, r.id)?.parent;
	}
	return !1;
}, ap = (e) => e.filter((e) => e.dx !== 0 || e.dy !== 0), op = (e, t, n, r) => {
	let i = rp(e, t, r), a = Xf(r.target, i.length);
	if (i.length < Yf.align[a]) return [];
	let { axis: o, fraction: s } = Zf[n], c = su(i.map((e) => e.box));
	return ap(i.map((e) => {
		let t = a === "parent" ? e.area : c, n = $f(t, o) - $f(e.box, o), r = Qf(t, o) + n * s;
		return tp(e.id, o, Math.round(r - Qf(e.box, o)));
	}));
}, sp = (e, t) => {
	let [n, ...r] = t.map((e) => e.area);
	return r.every((e) => e.x === n.x && e.y === n.y && e.width === n.width && e.height === n.height) ? n : an(e);
}, cp = (e, t, n, r) => {
	let i = rp(e, t, r);
	if (i.length < Yf.distribute[r.target]) return [];
	let a = n === "horizontal" ? "x" : "y", o = [...i].sort((e, t) => Qf(e.box, a) - Qf(t.box, a) || ep(e.box, a) - ep(t.box, a)), s = r.target === "parent" ? sp(e, i) : su(i.map((e) => e.box)), c = o.reduce((e, t) => e + $f(t.box, a), 0), l = ($f(s, a) - c) / (o.length - 1), u = 0;
	return ap(o.map((e, t) => {
		let n = Math.round(Qf(s, a) + u + l * t);
		return u += $f(e.box, a), tp(e.id, a, n - Qf(e.box, a));
	}));
}, lp = (e, t) => {
	for (let n of t) {
		let t = s(e.items, n.id);
		t && w(t.item, n.dx, n.dy);
	}
}, up = (e) => ({
	canUndo: !1,
	canRedo: !1,
	item: e,
	targets: [e],
	canGroup: e.kind === "container" && !e.grouped,
	canUngroup: e.kind === "container" && e.grouped,
	canEnter: e.kind === "container" && e.grouped
}), dp = (e) => e.targets ?? (e.item ? [e.item] : []), fp = (e) => dp(e).length > 0, pp = ({ item: e, policy: t }) => e !== void 0 && !!t?.isInOrder(e.id), mp = (e) => dp(e).filter((e) => !e.locked).length, hp = (e) => {
	let t = mp(e), n = Xf(e.alignTo ?? "selection", t);
	return t >= Yf.align[n];
}, gp = (e) => mp(e) >= Yf.distribute[e.alignTo ?? "selection"], _p = (e, t) => {
	let n = dp(e).map((e) => e.id);
	n.length > 0 && t(n);
}, vp = {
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
}, yp = () => Object.keys(vp).flatMap((e) => [!1, !0].map((t) => ({
	id: t ? `nudge-${e}-snap` : `nudge-${e}`,
	group: "arrange",
	label: ({ basic: n }) => n && !t ? A.commands.moveToRegion[e] : A.commands.nudge[e],
	icon: () => vp[e].icon,
	shortcuts: [{
		key: vp[e].key,
		shift: t
	}],
	isEnabled: (e) => fp(e) && (!e.basic || !!e.fillingRegions),
	ignoresRepeat: ({ basic: e }) => !!e,
	isRelevant: () => !1,
	run: (n, r) => _p(n, (n) => r.nudge(n, e, t))
}))), bp = {
	left: "mdi:align-horizontal-left",
	center: "mdi:align-horizontal-center",
	right: "mdi:align-horizontal-right",
	top: "mdi:align-vertical-top",
	middle: "mdi:align-vertical-center",
	bottom: "mdi:align-vertical-bottom"
}, xp = {
	horizontal: "mdi:arrow-expand-horizontal",
	vertical: "mdi:arrow-expand-vertical"
}, Sp = () => Object.keys(bp).map((e) => ({
	id: `align-${e}`,
	group: "arrange",
	label: () => A.commands.align[e],
	icon: () => bp[e],
	shortcuts: [],
	isEnabled: hp,
	run: (t, n) => _p(t, (t) => n.align(t, e))
})), Cp = () => Object.keys(xp).map((e) => ({
	id: `distribute-${e}`,
	group: "arrange",
	label: () => A.commands.distribute[e],
	icon: () => xp[e],
	shortcuts: [],
	isEnabled: gp,
	run: (t, n) => _p(t, (t) => n.distribute(t, e))
})), wp = [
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
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.requestDelete(e))
	},
	{
		id: "toggle-hidden",
		group: "edit",
		label: ({ item: e }) => e?.hidden ? A.commands.show : A.commands.hide,
		icon: ({ item: e }) => e?.hidden ? "mdi:eye-off-outline" : "mdi:eye-outline",
		shortcuts: [],
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.toggleFlag(e, "hidden"))
	},
	{
		id: "toggle-locked",
		group: "edit",
		label: ({ item: e }) => e?.locked ? A.commands.unlock : A.commands.lock,
		icon: ({ item: e }) => e?.locked ? "mdi:lock" : "mdi:lock-open-variant-outline",
		shortcuts: [],
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.toggleFlag(e, "locked"))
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
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.copy(e))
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
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.cut(e))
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
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.duplicate(e))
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
		label: (e) => pp(e) ? A.commands.moveToEnd : A.commands.bringToFront,
		icon: (e) => pp(e) ? "mdi:page-last" : "mdi:arrange-bring-to-front",
		shortcuts: [],
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.arrange(e, "front"))
	},
	{
		id: "send-to-back",
		group: "arrange",
		label: (e) => pp(e) ? A.commands.moveToStart : A.commands.sendToBack,
		icon: (e) => pp(e) ? "mdi:page-first" : "mdi:arrange-send-to-back",
		shortcuts: [],
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.arrange(e, "back"))
	},
	{
		id: "move-up",
		group: "arrange",
		label: (e) => pp(e) ? A.commands.moveUpInOrder : A.commands.moveUp,
		icon: () => "mdi:arrow-up",
		shortcuts: [{
			key: "ArrowUp",
			alt: !0
		}],
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.arrange(e, "up"))
	},
	{
		id: "move-down",
		group: "arrange",
		label: (e) => pp(e) ? A.commands.moveDownInOrder : A.commands.moveDown,
		icon: () => "mdi:arrow-down",
		shortcuts: [{
			key: "ArrowDown",
			alt: !0
		}],
		isEnabled: fp,
		run: (e, t) => _p(e, (e) => t.arrange(e, "down"))
	},
	...Sp(),
	...Cp(),
	...yp(),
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
		run: (e, t) => _p(e, (e) => t.group(e))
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
		isEnabled: fp,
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
], Tp = /* @__PURE__ */ new Set([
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
]), Ep = (e, t) => t.basic ? Tp.has(e) : t.policy?.allows(e, dp(t).map((e) => e.id)) ?? !0, Dp = wp.map((e) => ({
	...e,
	isEnabled: (t) => Ep(e.id, t) && e.isEnabled(t),
	run: (t, n) => {
		Ep(e.id, t) && e.run(t, n);
	}
})), Op = (e) => Dp.some((t) => t.id === e), kp = (e) => {
	let t = Dp.find((t) => t.id === e);
	if (!t) throw Error(`Unknown command ${e}`);
	return t;
}, Ap = (e, t) => {
	let n = t.ctrlKey || t.metaKey;
	return t.key.toLowerCase() === e.key.toLowerCase() && n === !!e.mod && (t.shiftKey === !!e.shift || jp(e)) && t.altKey === !!e.alt;
}, jp = (e) => e.key === "?" || e.key === "+", Mp = (e, t) => {
	let n = Dp.filter((t) => t.shortcuts.some((t) => Ap(t, e)));
	return t ? n.find((e) => e.isEnabled(t)) : n[0];
}, Np = {
	Delete: "Del",
	Backspace: "⌫",
	Escape: "Esc",
	ArrowLeft: "←",
	ArrowRight: "→",
	ArrowUp: "↑",
	ArrowDown: "↓"
}, Pp = (e, t) => {
	let n = Np[e.key] ?? e.key.toUpperCase();
	return t ? `${e.alt ? "⌥" : ""}${e.mod ? "⌘" : ""}${e.shift ? "⇧" : ""}${n}` : [
		e.mod ? "Ctrl" : "",
		e.alt ? "Alt" : "",
		e.shift ? "Shift" : "",
		n
	].filter(Boolean).join("+");
}, Fp = (e, t, n = !1) => {
	let r = e.label(t), [i] = e.shortcuts, a = i ? Pp(i, n) : "";
	return {
		label: r,
		icon: e.icon(t),
		title: a ? `${r} (${a})` : r,
		shortcut: a,
		enabled: e.isEnabled(t)
	};
}, Ip = [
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
], Lp = [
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
], Rp = [["paste", "paste-here"]], zp = (e, t, n) => e.flatMap((e, r) => e.map((e) => kp(e)).filter((e) => e.isRelevant?.(t) ?? !0).map((e, i) => {
	let a = Fp(e, t, n);
	return {
		id: e.id,
		label: a.label,
		icon: a.icon,
		shortcut: a.shortcut,
		disabled: !a.enabled,
		danger: e.id === "delete-item",
		separatorBefore: i === 0 && r > 0
	};
})), Bp = "default", Vp = "sending", Hp = (e) => ({
	ditherMode: e.ditherMode ?? Bp,
	refreshMode: e.refreshMode ?? Bp
}), Up = (e = "") => Object.hasOwn(A.sending.ditherModes, e), Wp = (e = "") => Object.hasOwn(A.sending.refreshModes, e), Gp = (e, { ditherMode: t, refreshMode: n }) => {
	let r = { ...e };
	return delete r.ditherMode, delete r.refreshMode, Up(t) && (r.ditherMode = t), Wp(n) && (r.refreshMode = n), r;
}, Kp = (e, t, n, r, i = Object.keys(n)) => {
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
				value: Bp,
				label: a
			}, ...s]
		} }
	};
}, qp = (e, t) => {
	let n = A.sending;
	return [{
		name: Vp,
		type: "expandable",
		flatten: !0,
		title: n.title,
		expanded: !1,
		schema: [Kp("ditherMode", n.ditherMode, n.ditherModes, e.ditherMode, t?.ditherMode), Kp("refreshMode", n.refreshMode, n.refreshModes, e.refreshMode, t?.refreshMode)]
	}];
}, Jp = (e) => {
	let { help: t, ditherModeHelp: n, refreshModeHelp: r } = A.sending;
	return {
		[Vp]: t,
		ditherMode: n,
		refreshMode: r
	}[e] ?? "";
}, Yp = [
	0,
	90,
	180,
	270
], Xp = (e, t) => Yp[(Yp.indexOf(e) + t + Yp.length) % Yp.length], Zp = [
	1,
	2,
	3,
	4
], Qp = (e) => Yp[e - 1], $p = (e) => Yp.some((t) => t === e), em = (e) => e === 90 || e === 270, tm = (e, t) => em(t) ? {
	width: e.height,
	height: e.width
} : {
	width: e.width,
	height: e.height
}, nm = (e, t) => e.width === t.width && e.height === t.height, rm = (e, t, n) => em(t) === em(n) ? e : {
	width: e.height,
	height: e.width
}, im = (e, t) => {
	let n = Number(e);
	return $p(n) ? n : t;
}, am = (e) => {
	if (!e) return "24";
	if (e.time_format === "12" || e.time_format === "24") return e.time_format;
	let t = e.time_format === "language" ? e.language : void 0;
	return new Intl.DateTimeFormat(t, { hour: "numeric" }).resolvedOptions().hour12 ? "12" : "24";
}, om = (e) => e.locale?.time_zone === "server" ? e.config?.time_zone : void 0, sm = (e, t = "custom", n) => {
	let r = xo(t);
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
}, cm = (e) => ({
	width: e.width,
	height: e.height,
	palette: e.palette,
	background: e.background,
	rotation: String(e.rotation),
	padding: e.padding,
	snapSize: e.snapSize,
	mediaAsDesigned: e.mediaAsDesigned,
	...Hp(e)
}), lm = (e) => ({
	name: e.name,
	language: e.language,
	timeFormat: e.timeFormat,
	...cm(e.display)
}), um = (e, t) => t === "accent" || fo[e].includes(t) ? t : "white", dm = (e, t) => {
	let n = {
		...cm(e),
		...t
	}, r = {
		width: Math.round(Number(n.width) || 0),
		height: Math.round(Number(n.height) || 0)
	}, i = !nm(r, e), a = im(n.rotation, e.rotation), o = i ? r : rm(r, e.rotation, a), s = n.palette in uo ? n.palette : "bw", c = s === e.palette && n.background === e.background;
	return {
		...Gp(e, n),
		...i ? {
			profileId: "custom",
			deviceId: null
		} : {},
		...o,
		rotation: a,
		palette: s,
		background: c ? e.background : um(s, n.background),
		padding: Math.round(Number(n.padding) || 0),
		snapSize: Math.round(Number(n.snapSize) || 0),
		mediaAsDesigned: n.mediaAsDesigned === !0
	};
}, fm = (e, t) => {
	let n = {
		...lm(e),
		...t
	}, r = structuredClone(e);
	return r.name = String(n.name), n.language && (r.language = n.language), (n.timeFormat === "12" || n.timeFormat === "24") && (r.timeFormat = n.timeFormat), r.display = dm(e.display, t), r;
}, pm = (e) => {
	let { name: t, language: n, timeFormat: r, display: i } = e;
	return {
		name: t,
		language: n,
		...r ? { timeFormat: r } : {},
		display: i
	};
}, mm = ({ width: e, height: t }, n) => n * 2 < Math.min(e, t), hm = ({ width: e, height: t }) => Math.ceil(Math.min(e, t) / 2) - 1, gm = (e) => {
	let { width: t, height: n, padding: r, snapSize: i } = e;
	return t >= 64 && t <= 4096 && n >= 64 && n <= 4096 && r >= 0 && mm(e, r) && i >= 1 && i <= 256;
}, _m = (e) => {
	let t = hm(e);
	return t < 0 || mm(e, e.padding) ? "" : A.dashboardSettings.paddingTooLarge(t);
}, vm = (e) => !gm(e) && gm({
	...e,
	padding: 0,
	snapSize: 1
}), ym = (e) => !!e.name.trim() && gm(e.display), bm = (e, t, n, r) => {
	let i = t.trim().toLocaleLowerCase(r);
	return e.filter((e) => !i || e.name.toLocaleLowerCase(r).includes(i)).sort((e, t) => n === "name" ? e.name.localeCompare(t.name, r) : t.updatedAt.localeCompare(e.updatedAt) || e.name.localeCompare(t.name, r));
}, xm = (e, t) => new Set(e.map(({ name: e }) => e.toLocaleLowerCase(t))), Sm = (e, t) => `${Array.from(e).slice(0, 100 - t.length).join("").trimEnd()}${t}`, Cm = (e, t, n) => {
	let r = xm(t, n), i = Sm(e.name, " copy"), a = 2;
	for (; r.has(i.toLocaleLowerCase(n));) i = Sm(e.name, ` copy ${a++}`);
	return i;
}, wm = (e, t, n) => xm(t, n).has(e.name.toLocaleLowerCase(n)) ? Cm(e, t, n) : e.name, Tm = (e, t) => ({
	...structuredClone(e),
	id: "",
	name: t,
	status: "draft",
	createdAt: "",
	updatedAt: ""
}), Em = (e, t) => JSON.stringify({
	...e,
	updatedAt: ""
}) === JSON.stringify({
	...t,
	updatedAt: ""
}), Dm = (e, t) => {
	let { name: n, status: r } = t;
	return Em({
		...e,
		name: n,
		status: r
	}, t);
}, Om = (e, t, n) => ({
	...sm(n),
	...e,
	name: wm(e, t, n)
}), km = Object.keys(uo).filter(So), Am = bo.filter((e) => e.id !== "custom"), jm = (e, t) => [.../* @__PURE__ */ new Set([...e, t])].map((e) => {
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
}), Mm = (e, t) => ({
	name: e,
	label: t,
	required: !0,
	selector: { number: {
		mode: "box",
		min: 64,
		max: 4096,
		unit_of_measurement: "px"
	} }
}), Nm = () => [{
	name: "dimensions",
	type: "grid",
	flatten: !0,
	schema: [Mm("width", A.fields.width), Mm("height", A.fields.height)]
}], Pm = (e) => [{
	name: "palette",
	label: A.fields.palette,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e.map((e) => ({
			value: e,
			label: uo[e]
		}))
	} }
}], Fm = (e) => [{
	name: "background",
	label: A.fields.background,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e.map((e) => ({
			value: e,
			label: vo(e)
		}))
	} }
}], Im = "mediaAsDesigned", Lm = () => [{
	name: Im,
	label: A.fields.mediaAsDesigned,
	selector: { boolean: {} }
}], Rm = (e, t) => (n) => n.name === "timeFormat" && !t ? A.fields.timeFormatHelp : n.name === "mediaAsDesigned" ? A.fields.mediaAsDesignedHelp(e) : Jp(n.name), zm = (e = !1) => [{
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
}], Bm = (e = !0) => [{
	name: "name",
	label: A.fields.name,
	required: e,
	selector: { text: {} }
}], Vm = (e) => [{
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
}], Hm = (e, t) => [...Bm(), ...Vm(jm(e, t))], Um = (e) => [
	...Fm(fo[e.palette]),
	...Lm(),
	...zm(!mm(e, e.padding))
], Wm = (e) => "label" in e ? e.label : e.title ?? "", Gm = {
	bwr: "#d32f2f",
	bwry: "#d32f2f",
	bwy: "#d6a800",
	spectra6: "#246bfd",
	seven_color: "#ff8000"
}, Km = (e) => Gm[e] ?? "#202124", qm = (e, t, n) => {
	let r = new Date(e.updatedAt);
	return Number.isNaN(r.getTime()) ? "" : new Intl.DateTimeFormat(t, n).format(r);
}, Jm = (e, t) => qm(e, t, { dateStyle: "medium" }), Ym = (e, t) => qm(e, t, {
	dateStyle: "medium",
	timeStyle: "short"
}), Xm = (e, t) => qm(e, t, {
	dateStyle: "medium",
	timeStyle: "medium"
}) || A.versions.noTime, Zm = {
	profileId: "custom",
	deviceId: null
}, Qm = (e, t) => ({
	...e,
	...t,
	background: um(t.palette, e.background)
}), $m = (e, t) => Qm(e, {
	...Zm,
	deviceId: t.id,
	...tm(t, e.rotation),
	palette: t.palette
}), eh = (e, t) => ({
	...e,
	...Zm,
	deviceId: t.id,
	...tm(t, e.rotation)
}), th = (e, t, n = t.defaultPalette) => Qm(e, {
	profileId: t.id,
	deviceId: null,
	...tm(t, e.rotation),
	palette: t.palettes.includes(n) ? n : t.defaultPalette
}), nh = (e, t) => {
	let [n] = t;
	return n ? $m(e, n) : th(e, Am[0]);
}, rh = (e) => ({
	...e,
	...Zm
}), ih = (e, t) => Qm(t, {
	profileId: e.profileId,
	deviceId: e.deviceId,
	...rm({
		width: e.width,
		height: e.height
	}, e.rotation, t.rotation),
	palette: e.palette
}), ah = (e) => Am.find(({ id: t }) => t === e), oh = (e) => e.deviceId ? "device" : ah(e.profileId) ? "preset" : "custom", sh = (e, t, n) => {
	if (t === "custom") return km;
	if (t === "device") return n ? km : [];
	let { palettes: r } = xo(e.profileId);
	return !n || r.includes(n.palette) ? r : [...r, n.palette];
}, ch = (e, t) => {
	let n = t.find(({ id: t }) => t === e.deviceId);
	if (n) return nm(tm(n, e.rotation), e) ? void 0 : n;
}, lh = (e, t) => !nm(e, t) || e.palette !== t.palette || e.padding !== t.padding, uh = (e) => e.target.value, dh = (e) => e.composedPath().some((e) => e instanceof HTMLElement && (e.matches("input, textarea, select") || e.isContentEditable)), fh = [
	"dialog",
	"[role='dialog']",
	"[role='alertdialog']",
	"[role='listbox']",
	"[role='menu']"
].join(), ph = (e) => e.composedPath().some((e) => e instanceof HTMLElement && e.matches(fh)), mh = [
	"button",
	"summary",
	"[role='button']"
], hh = [
	...mh,
	"[role='checkbox']",
	"[role='menuitem']",
	"[role='menuitemcheckbox']",
	"[role='menuitemradio']",
	"[role='option']",
	"[role='radio']",
	"[role='switch']",
	"[role='tab']",
	"[role='treeitem']"
], gh = (e, t) => {
	let [n] = e.composedPath();
	return n instanceof HTMLElement && n.matches(t.join());
}, _h = (e, t) => e.key === "Enter" && !t && gh(e, mh), vh = (e, t) => e.defaultPrevented || dh(e) || ph(e) ? !0 : !t && gh(e, hh), yh = () => /Mac|iPhone|iPad/.test(navigator.platform), bh = (e) => e.shiftKey || e.ctrlKey || e.metaKey, xh = (e, t, n) => {
	let r = URL.createObjectURL(new Blob([t], { type: n })), i = document.createElement("a");
	i.href = r, i.download = e, i.click(), URL.revokeObjectURL(r);
}, Sh = (e) => new Promise((t) => {
	let n = document.createElement("input");
	n.type = "file", n.accept = e, n.addEventListener("change", () => t(n.files?.[0])), n.addEventListener("cancel", () => t(void 0)), n.click();
}), Ch = (e) => {
	e.tabIndex = -1, e.addEventListener("blur", () => e.removeAttribute("tabindex"), { once: !0 }), e.focus({ preventScroll: !0 });
}, wh = (e, t) => {
	let n = document.elementFromPoint(e, t), r = n?.shadowRoot?.elementFromPoint(e, t);
	for (; r && r !== n;) n = r, r = n.shadowRoot?.elementFromPoint(e, t);
	return n ?? void 0;
}, Th = () => {
	let e = document.activeElement;
	for (; e?.shadowRoot?.activeElement;) e = e.shadowRoot.activeElement;
	return e instanceof HTMLElement ? e : void 0;
}, Eh = () => {
	let e = Th();
	e?.matches("[role='treeitem']") && e.blur();
}, Dh = "1.2", Oh = 2e6, kh = /^Missing closing ['"]quote/, Ah = /^[^'"]*[-:,[] *\{[{%]/, jh = /^\S(?:.*\S)?(?:\n+ *\S(?:.*\S)?)+\n?$/, Mh = /[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g, Nh = [
	/^(?:on|off|yes|no|=|<<)$/i,
	/^[-+]?\.?\d[\d_.:]*(?:e[-+]?\d+)?$/i,
	/^[-+]?0[bx][\da-f_]+$/i,
	/^\d{4}-\d/
], Ph = (e) => {
	let t = e.charCodeAt(0).toString(16);
	return t.length > 2 ? `\\u${t.padStart(4, "0")}` : `\\x${t.padStart(2, "0")}`;
}, Fh = (e) => jh.test(e) && e.search(Mh) < 0 ? k.BLOCK_LITERAL : /[\t\n\r]/.test(e) || e.search(Mh) >= 0 || Nh.some((t) => t.test(e)) ? k.QUOTE_DOUBLE : void 0, Ih = (e) => {
	let t = new Gi(e, {
		aliasDuplicateObjects: !1,
		version: Dh
	});
	return Nn(t, { Scalar: (e, t) => {
		typeof t.value == "string" && (t.type = Fh(t.value));
	} }), t.toString({
		doubleQuotedMinMultiLineLength: Infinity,
		lineWidth: 0
	}).replace(Mh, Ph);
}, Lh = class extends Error {
	constructor(e, t) {
		super(e), this.line = t;
	}
}, Rh = (e, t) => {
	let n = /* @__PURE__ */ new Map();
	for (let { key: r, value: i } of e.items) {
		let a = zh(r, t), o = E(r) ? r : e;
		if (typeof a != "string") return t(A.yamlFile.keyIsNotText, o);
		n.has(a) && t(A.yamlFile.repeatedKey, o), n.set(a, zh(i, t));
	}
	return Object.fromEntries(n);
}, zh = (e, t) => Tn(e) ? t(A.yamlFile.reference, e) : O(e) && e.tag ? t(A.yamlFile.tag, e) : Dn(e) ? Rh(e, t) : On(e) ? e.items.map((e) => zh(e, t)) : E(e) ? e.value : null, Bh = (e) => {
	let t = 0, n = "";
	for (let r of new Ga().lex(e)) {
		if (t += 1, t > Oh) throw Error(A.yamlFile.tooManyValues);
		/^['"]/.test(r) && (n = r);
	}
	return e.length - n.length;
}, Vh = (e, t, n) => {
	switch (e) {
		case "MULTIPLE_DOCS": return A.yamlFile.severalDocuments;
		case "RESOURCE_EXHAUSTION": return A.app.fileTooDeep;
		default: return n ? A.yamlFile.templateWithoutQuotes(t) : A.yamlFile.invalid(t);
	}
}, Hh = (e) => {
	let t = Bh(e), n = new Ka(), r = no(e, {
		lineCounter: n,
		prettyErrors: !1,
		schema: "core",
		uniqueKeys: !1,
		version: Dh
	}), i = (e) => n.linePos(e).line, a = (t) => {
		let [r, i] = n.lineStarts.slice(t - 1, t + 1);
		return Ah.test(e.slice(r, i));
	}, [o] = r.errors;
	if (o) {
		let e = kh.test(o.message), n = i(e ? t : o.pos[0]), r = !e && a(n);
		throw new Lh(Vh(o.code, n, r), n);
	}
	if (r.directives.yaml.version !== Dh) throw Error(A.yamlFile.otherVersion);
	return zh(r.contents, (e, t) => {
		let n = i(t.range?.[0] ?? 0);
		throw new Lh(e === A.yamlFile.keyIsNotText && a(n) ? A.yamlFile.templateWithoutQuotes(n) : e(n), n);
	});
}, Uh = (e) => typeof e == "string" && e !== "" ? e : void 0, Wh = (e) => {
	if (typeof e == "object" && e && "code" in e) return Uh(e.code);
}, Gh = /* @__PURE__ */ new Map([
	["layout_does_not_fit", () => A.app.layoutDoesNotFit],
	["mode_is_fixed", () => A.app.modeIsFixed],
	["save_unconfirmed", () => A.app.saveUnconfirmed]
]), H = (e, t) => {
	let n = Gh.get(Wh(e) ?? "");
	return n ? n() : e instanceof Error || typeof e == "object" && e && "message" in e ? Uh(e.message) ?? t : Uh(e) ?? t;
}, Kh = (e) => Wh(e) === void 0, qh = class extends Error {
	constructor(e) {
		let { mayBeCreated: t, mayBeCreatedListOld: n } = A.app;
		super(e ? n : t), this.isListOld = e;
	}
}, Jh = (e) => Wh(e) === "save_unconfirmed", Yh = [".ttf", ".otf"], Xh = Yh.join(","), Zh = 2097152, Qh = (e) => Yh.some((t) => e.toLowerCase().endsWith(t)), $h = async (e) => {
	let t = new Uint8Array(await e.arrayBuffer()), n = 32768, r = "";
	for (let e = 0; e < t.length; e += n) r += String.fromCharCode(...t.subarray(e, e + n));
	return btoa(r);
}, eg = (e) => e < 1048576 ? `${Math.max(1, Math.round(e / 1024))} KB` : `${(e / 1048576).toFixed(1)} MB`, tg = "dashboard", ng = /\.ya?ml$/i, rg = [
	"application/yaml",
	"application/x-yaml",
	"text/yaml",
	"text/x-yaml"
], ig = [
	".json",
	"application/json",
	".yaml",
	".yml",
	...rg
].join(","), ag = 16777216, og = 3670016, sg = 201, cg = /(?<!\\)(?:\\\\)*\\ud[89a-f]/, lg = (e, t) => `${e.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || tg}.${t}`, ug = (e, t) => t === "yaml" ? {
	text: Ih(e),
	type: "application/yaml"
} : {
	text: JSON.stringify(e, null, 2),
	type: "application/json"
}, dg = (e) => Object.fromEntries(e.map((e) => [e.source, e.suggestion])), fg = (e) => {
	try {
		return JSON.parse(e);
	} catch {
		return;
	}
}, pg = (e) => {
	let t = [e];
	for (let e = 0; e < sg; e += 1) if (t = t.flatMap((e) => typeof e == "object" && e ? Object.values(e) : []), t.length === 0) return !1;
	return !0;
}, mg = (e) => typeof e == "number" ? !Number.isFinite(e) : typeof e == "object" && !!e && Object.values(e).some(mg), hg = (e) => typeof e == "number" && Number.isInteger(e) && e >= 1 && e <= 4096, gg = (e) => gc(e) && Object.keys(e).length === 2 && hg(e.width) && hg(e.height), _g = (e, t) => [e.name, e.id].filter((e) => typeof e == "string").map((e) => e.trim()).find((e) => e !== "" && [...e].length <= 100) ?? t, vg = (e, t) => {
	if (Array.isArray(e)) for (let [n, r] of e.entries()) {
		if (!gc(r)) continue;
		let e = _g(r, `${t}[${n}]`);
		if (r.kind === "container" && vg(r.children, `${e}.children`), r.kind !== "widget") continue;
		let { widget: i } = r;
		if (gc(i) && "fallbackSize" in i && !gg(i.fallbackSize)) throw Error(A.app.invalidFallbackSize(e));
	}
}, yg = ({ name: e = "", type: t }) => ng.test(e) || rg.includes(t), bg = (e) => {
	let t = fg(e);
	if (t === void 0) throw Error(A.app.notAJsonFile);
	return t;
}, xg = async (e) => {
	if (e.size > 16777216) throw Error(A.app.fileTooLarge(eg(ag)));
	let t = yg(e), n = await e.text(), r = t ? Hh(n) : bg(n);
	if (pg(r)) throw Error(A.app.fileTooDeep);
	if (mg(r)) throw Error(A.app.numberNotFinite);
	gc(r) && gc(r.dashboard) && vg(r.dashboard.items, "items");
	let i = JSON.stringify(r);
	if (new TextEncoder().encode(i).length > 3670016) throw Error(A.app.contentTooLarge(eg(og)));
	if (cg.test(i)) throw Error(t ? A.app.notAYamlFile : A.app.notAJsonFile);
	return r;
}, Sg = (e) => {
	switch (Wh(e)) {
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
}, Cg = (e) => e.callWS({
	type: "opendisplay_studio/bootstrap",
	language: e.language
}), wg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/layout_frames",
	width: t.width,
	height: t.height,
	padding: t.padding,
	layout: n
}), Tg = (e) => e.callWS({
	type: "opendisplay_studio/reload_widgets",
	language: e.language
}), Eg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/migrate_widgets",
	widgets: t
})).widgets, Dg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/create_dashboard",
	dashboard: t
})).dashboard, Og = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/create_dashboard",
	dashboard: t,
	as_advanced: !0
})).dashboard, kg = (e, t, n = !1) => e.callWS({
	type: "opendisplay_studio/update_dashboard",
	dashboard_id: t.id,
	dashboard: t,
	overwrite: n
}), Ag = (e, t, n) => e.callWS({
	type: "opendisplay_studio/change_display",
	dashboard: t,
	display: t.display,
	...n && { colorMap: n }
}), jg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/free_container",
	dashboard: t,
	container_id: n
}), Mg = (e, t) => e.callWS({
	type: "opendisplay_studio/get_dashboard",
	dashboard_id: t
}), Ng = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/list_versions",
	dashboard_id: t
})).versions, Pg = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/preview_version",
	dashboard_id: t,
	version: n
})).imageUrl, Fg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/dashboard_picture",
	dashboard_id: t,
	draw: n
}), Ig = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/restore_version",
	dashboard_id: t.id,
	version: n,
	updated_at: t.updatedAt
})).dashboard, Lg = async (e, t) => {
	await e.callWS({
		type: "opendisplay_studio/delete_dashboard",
		dashboard_id: t
	});
}, Rg = (e, t) => e.callWS({
	type: "opendisplay_studio/compose_preview",
	dashboard: structuredClone(t)
}), zg = (e, t) => e.callWS({
	type: "opendisplay_studio/preview_sending",
	dashboard: structuredClone(t)
}), Bg = (e) => e.callWS({ type: "opendisplay_studio/list_devices" }), Vg = async (e, t) => {
	await e.callWS({
		type: "opendisplay_studio/send_orientation_card",
		device_id: t
	});
}, Hg = (e, t) => e.callWS({
	type: "opendisplay_studio/send_to_device",
	dashboard: structuredClone(t)
}), Ug = (e, t, n) => e.subscribeMessage(n, {
	type: "opendisplay_studio/subscribe_delivery",
	device_id: t
}, { resubscribe: !1 }), Wg = (e, t) => e.subscribeMessage(t, { type: "opendisplay_studio/subscribe_displays" }, { resubscribe: !1 }), Gg = async (e, t, n) => {
	await e.callWS({
		type: "opendisplay_studio/set_display_schedule",
		device_id: t,
		...n
	});
}, Kg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/export_dashboard",
	dashboard: structuredClone(t)
})).file, qg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/export_broken_dashboard",
	dashboard_id: t
})).record, Jg = (e, t, n, r) => e.callWS({
	type: "opendisplay_studio/prepare_import",
	file: t,
	mode: n.mode,
	display: n.display,
	...r && { choices: r }
}), Yg = (e, t, n, r) => {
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
}, Xg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/list_starters",
	...t
})).starters, Zg, Qg = (e) => (Zg ??= e.callWS({ type: "opendisplay_studio/list_icons" }).then((e) => ({
	names: e.icons,
	glyphs: Object.fromEntries(Object.entries(e.glyphs).map(([e, t]) => [e, String.fromCodePoint(t)]))
})), Zg), $g = async (e) => (await e.callWS({ type: "opendisplay_studio/list_fonts" })).fonts, e_ = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/install_font",
	filename: t,
	data: n
})).fonts, t_ = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/delete_font",
	name: t,
	force: n
})).fonts, n_, r_ = (e) => (n_ ??= $g(e).catch((e) => {
	throw n_ = void 0, e;
}), n_), i_ = (e) => {
	n_ = Promise.resolve(e);
}, a_ = (e) => [e.family, e.style].filter((e) => e !== "" && e !== "Regular").join(" "), o_ = (e, t) => e.find((e) => e.name === t), U = (e, t, ...n) => {
	e.dispatchEvent(new CustomEvent(t, {
		detail: n[0],
		bubbles: !0,
		composed: !0
	}));
}, s_ = .01, c_ = (e) => e.splits ?? [], l_ = (e) => [...e.regions.map(({ id: e }) => e), ...c_(e).map(({ newRegion: e }) => e)], u_ = (e, t) => {
	let n = new Set(e);
	for (let { region: e, newRegion: r } of t) n.has(e) && n.add(r);
	return n;
}, d_ = (e, t) => u_(t.map(({ id: e }) => e), c_(e)), f_ = (e, t) => e.regions.find((n) => d_(e, [n]).has(t)), p_ = (e, t) => c_(e).some(({ region: e }) => e === t.id), m_ = (e) => e.columnSizes !== void 0 || e.rowSizes !== void 0 || c_(e).length > 0, h_ = (e, t) => {
	let n = {
		...e,
		splits: t
	};
	return t.length === 0 && delete n.splits, n;
}, g_ = (e) => {
	let t = d_(e, e.regions);
	return h_(e, c_(e).filter(({ region: e }) => t.has(e)));
}, __ = (e, t) => (t === "columns" ? e.columnSizes : e.rowSizes) ?? Array.from({ length: e[t] }, () => 1), v_ = (e) => {
	let t = e.reduce((e, t) => e + t, 0), n = 0;
	return [0, ...e.map((e) => (n += e) / t)];
}, y_ = (e, { direction: t, sizes: [n, r] }) => {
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
}, b_ = (e) => {
	let t = v_(__(e, "columns")), n = v_(__(e, "rows")), r = new Map(e.regions.map(({ id: e, row: r, column: i, rowSpan: a, columnSpan: o }) => [e, {
		left: t[i],
		top: n[r],
		right: t[i + o],
		bottom: n[r + a]
	}]));
	for (let t of c_(e)) {
		let e = r.get(t.region);
		if (!e) continue;
		let [n, i] = y_(e, t);
		r.set(t.region, n).set(t.newRegion, i);
	}
	return r;
}, x_ = (e) => {
	let t = [...new Set(e.flat())].sort((e, t) => e - t), n = t.map((e) => [e]), r = (e) => t[e + 1] - t[e], i = t.slice(1).map((e, t) => t).sort((e, t) => r(e) - r(t));
	for (let r of i) {
		let i = n.findIndex((e) => e.includes(t[r])), a = [...n[i], ...n[i + 1]], o = a[a.length - 1] - a[0] < s_, s = e.some(([e, t]) => a.includes(e) && a.includes(t));
		o && !s && (n = [
			...n.slice(0, i),
			a,
			...n.slice(i + 2)
		]);
	}
	return new Map(n.flatMap((e, t) => e.map((e) => [e, t])));
}, S_ = (e) => {
	let t = [...b_(e)], n = x_(t.map(([, { left: e, right: t }]) => [e, t])), r = x_(t.map(([, { top: e, bottom: t }]) => [e, t])), i = (e, t) => e.get(t) ?? 0;
	return new Map(t.map(([e, { left: t, top: a, right: o, bottom: s }]) => [e, {
		left: i(n, t),
		top: i(r, a),
		right: i(n, o),
		bottom: i(r, s)
	}]));
}, C_ = (e, t) => e.top - t.top || e.left - t.left, w_ = (e) => [...S_(e)].sort(([, e], [, t]) => C_(e, t)).map(([e]) => e), T_ = (e, t, n) => {
	let r = S_(e), i = r.get(t);
	if (!i) return;
	let { left: a, top: o, right: s, bottom: c } = i, [l, u] = {
		left: [a - .5, o + .5],
		right: [s + .5, o + .5],
		up: [a + .5, o - .5],
		down: [a + .5, c + .5]
	}[n];
	return [...r].find(([, e]) => l > e.left && l < e.right && u > e.top && u < e.bottom)?.[0];
}, E_ = (e, t, n) => {
	let r = w_(e).filter((e) => t.has(e));
	return r.find((e) => n.has(e)) ?? r[0];
}, D_ = (e, t, n) => {
	let r = c_(e), i = r.findLastIndex(({ region: e, newRegion: n }) => e === t || n === t);
	if (i < 0) return;
	let { region: a, newRegion: o } = r[i], s = r.slice(i + 1), c = u_([a, o], s), l = E_(e, c, n), u = (e) => e === a ? l : e, d = r.slice(0, i).map((e) => ({
		...e,
		region: u(e.region),
		newRegion: u(e.newRegion)
	})), f = s.filter(({ region: e }) => !c.has(e)), p = e.regions.map((e) => ({
		...e,
		id: u(e.id)
	}));
	return h_({
		...e,
		regions: p
	}, [...d, ...f]);
}, O_ = 26, k_ = (e) => {
	let t = String.fromCharCode(65 + e % O_);
	return e < O_ ? t : k_(Math.floor(e / O_) - 1) + t;
}, A_ = "region-", j_ = (e) => {
	let t = 1;
	for (; e.has(`${A_}${t}`);) t += 1;
	let n = `${A_}${t}`;
	return e.add(n), n;
}, M_ = (e) => e.rowSpan > 1 || e.columnSpan > 1, N_ = (e, t) => e.row - t.row || e.column - t.column, P_ = (e) => {
	let t = [];
	for (let n = e.row; n < e.row + e.rowSpan; n += 1) for (let r = e.column; r < e.column + e.columnSpan; r += 1) t.push({
		row: n,
		column: r
	});
	return t;
}, F_ = (e, t) => e.regions.find((e) => P_(e).some((e) => e.row === t.row && e.column === t.column)), I_ = (e, t) => ({
	row: Math.min(e.row, t.row),
	column: Math.min(e.column, t.column),
	rowSpan: Math.abs(e.row - t.row) + 1,
	columnSpan: Math.abs(e.column - t.column) + 1
}), L_ = (e, t = new Set(l_(e))) => {
	let n = [...e.regions];
	for (let r = 0; r < e.rows; r += 1) for (let i = 0; i < e.columns; i += 1) F_({
		...e,
		regions: n
	}, {
		row: r,
		column: i
	}) || n.push({
		id: j_(t),
		row: r,
		column: i,
		rowSpan: 1,
		columnSpan: 1
	});
	return R_(n);
}, R_ = (e) => [...e.filter(M_), ...e.filter((e) => !M_(e)).sort(N_)], z_ = (e, t, n) => ({
	columns: e,
	rows: t,
	gap: n,
	regions: L_({
		columns: e,
		rows: t,
		gap: n,
		regions: []
	})
}), B_ = (e, t) => e.row >= t.row && e.column >= t.column && e.row + e.rowSpan <= t.row + t.rowSpan && e.column + e.columnSpan <= t.column + t.columnSpan, V_ = (e, t) => e.row < t.row + t.rowSpan && e.row + e.rowSpan > t.row && e.column < t.column + t.columnSpan && e.column + e.columnSpan > t.column, H_ = (e, t) => e.regions.filter((e) => V_(e, t)).sort(N_), U_ = (e, t) => {
	let n = {
		row: 0,
		column: 0,
		rowSpan: e.rows,
		columnSpan: e.columns
	}, r = H_(e, t);
	return B_(t, n) && d_(e, r).size > 1 && r.every((e) => B_(e, t));
}, W_ = (e, t, n) => {
	let r = H_(e, t), i = E_(e, d_(e, r), n), a = e.regions.filter((e) => !r.includes(e)), o = g_({
		...e,
		regions: a
	}), s = R_([...a, {
		id: i,
		...t
	}]);
	return {
		...o,
		regions: s
	};
}, G_ = (e, t) => p_(e, t) || M_(t), K_ = (e, t, n) => D_(e, t, n) ?? q_(e, t), q_ = (e, t) => {
	let n = e.regions.find((e) => e.id === t);
	if (!n) return e;
	let r = e.regions.filter((e) => e !== n), i = {
		id: n.id,
		row: n.row,
		column: n.column,
		rowSpan: 1,
		columnSpan: 1
	}, a = L_({
		...e,
		regions: [...r, i]
	});
	return {
		...e,
		regions: a
	};
}, J_ = (e, t, n) => {
	let r = {
		row: 0,
		column: 0,
		rowSpan: n,
		columnSpan: t
	}, i = e.regions.filter((e) => B_(e, r)), a = g_({
		...e,
		columns: t,
		rows: n,
		regions: i
	});
	t !== e.columns && delete a.columnSizes, n !== e.rows && delete a.rowSizes;
	let o = new Set(l_(e));
	return {
		...a,
		regions: L_(a, o)
	};
}, Y_ = (e, { columns: t, rows: n, regions: r }) => {
	let i = new Set(l_(e)), a = r.map((e) => ({
		id: j_(i),
		...e
	}));
	return {
		columns: t,
		rows: n,
		gap: e.gap,
		regions: R_(a)
	};
}, X_ = (e, t) => e.regions.find((e) => t.x >= e.x && t.x < e.x + e.width && t.y >= e.y && t.y < e.y + e.height)?.id, Z_ = (e, t, n, r) => {
	let i = structuredClone(e);
	return i.mode = t, t === "basic" ? i.layout ??= r ?? z_(2, 2, n) : delete i.layout, i;
}, Q_ = (e) => e.items.filter((e) => e.kind === "widget"), $_ = (e, t) => Q_(e).find((e) => e.region === t), ev = (e) => new Set(Q_(e).flatMap((e) => e.region ?? [])), tv = (e, t, n) => {
	let r = ev(e), i = l_(t).filter((e) => !r.has(e));
	return i.includes(n) ? n : i[0];
}, nv = (e, t, n, r) => {
	let i = Zc(t, 0, 0, e);
	return i.region = n, r && (i.frame = { ...r }), e.items.push(i), i;
}, rv = (e, t, n) => {
	let r = Q_(e).find((e) => e.id === t), { layout: i } = e;
	if (!r || !i || !l_(i).includes(n)) return;
	let a = $_(e, n);
	a && (a.region = r.region), r.region = n;
}, iv = (e, t) => w_(t).flatMap((t) => $_(e, t) ?? []), av = (e, t, n) => {
	let r = new Set(l_(n)), i = ev(e), a = w_(n).filter((e) => !i.has(e)), o = iv(e, t).filter((e) => !r.has(e.region ?? "")), s = o.slice(a.length);
	return o.slice(0, a.length).forEach((e, t) => {
		e.region = a[t];
	}), e.items = e.items.filter((e) => e.kind !== "widget" || !s.includes(e)), e.layout = n, s;
}, ov = (e, t) => {
	let { layout: n } = e;
	return n ? av(e, n, W_(n, t, ev(e))) : [];
}, sv = (e, t) => {
	let { layout: n } = e;
	return n ? av(e, n, K_(n, t, ev(e))) : [];
}, cv = (e, t) => {
	let { layout: n } = e;
	return n ? av(e, n, J_(n, t.columns, t.rows)) : [];
}, lv = (e, t) => {
	let { layout: n } = e;
	return n ? av(e, n, Y_(n, t)) : [];
}, uv = (e, t) => {
	e.layout &&= {
		...e.layout,
		gap: t
	};
}, dv = [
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
], fv = "two-by-two", pv = "one-region", mv = {
	width: 72,
	height: 64
}, hv = 8, gv = 4, _v = (e) => A.basic.readyMade[e], vv = (e) => e.map(({ row: e, column: t, rowSpan: n, columnSpan: r }) => [
	e,
	t,
	n,
	r
].join()).sort().join(";"), yv = (e) => dv.find((t) => !m_(e) && t.columns === e.columns && t.rows === e.rows && vv(t.regions) === vv(e.regions)), bv = (e, t, n, r) => (e + n) / t * r - n, xv = (e, { width: t, height: n, padding: r }, i) => e.regions.every((a) => {
	let o = bv(t - 2 * r, e.columns, i, a.columnSpan), s = bv(n - 2 * r, e.rows, i, a.rowSpan);
	return o >= mv.width && s >= mv.height && o <= hv * s && s <= gv * o;
}), Sv = (e, t, n) => {
	let r = n && yv(n)?.id;
	return dv.filter((n) => n.id === pv || n.id === r || xv(n, e, t));
}, Cv = (e) => {
	let { layout: t, display: n } = e;
	if (!t) return e;
	let r = Sv(n, t.gap), i = yv(t);
	if (!i || r.includes(i)) return e;
	let a = r.find(({ id: e }) => e === fv) ?? r[0], o = structuredClone(e);
	return lv(o, a), o;
}, wv = ({ display: e, language: t }) => {
	if (!gm(e)) return;
	let { width: n, height: r, padding: i, palette: a } = e;
	return {
		width: n,
		height: r,
		padding: i,
		palette: a,
		language: t
	};
}, Tv = (e, t) => {
	let { display: n, language: r } = e.file.dashboard, i = wv(t);
	return i !== void 0 && r === i.language && n.width === i.width && n.height === i.height && n.padding === i.padding && n.palette === i.palette;
}, Ev = class {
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
}, Dv = (e, t, n) => e.find(({ id: e }) => e === t?.id) ?? (n ? e[0] : void 0), Ov = (e, t, n) => t.name.trim() ? t.name : wm(e, n, t.language), kv = (e, t, n) => ({
	...sm(t.language),
	...e,
	...pm(t),
	name: Ov(e, t, n)
}), Av = async (e, t, n, r, i) => {
	let { design: a } = await Yg(e, t.file, n);
	return kv(a, r, i);
}, jv = (e) => {
	switch (Wh(e)) {
		case "entity_does_not_fit":
		case "too_many_choices": return A.starters.sourceDoesNotFit;
		case "entity_not_here": return A.starters.sourceNotHere;
		default: return H(e, A.app.createFailed);
	}
}, Mv = ({ width: e, height: t, rotation: n }) => `${e}x${t}, ${n}°`, Nv = class {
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
				(!n || Mv(n.display) !== t.shape) && this.kept.delete(e);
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
		let i = Mv(t);
		n === null || !r || Mv(r) !== i || this.kept.get(e)?.url !== n && (this.kept.set(e, {
			url: n,
			shape: i
		}), this.onChange());
	}
}, Pv = (e) => ({
	language: e.language,
	locale: e.locale,
	timeZone: om(e),
	now: /* @__PURE__ */ new Date()
}), Fv = (e, t) => {
	let n = new Intl.DateTimeFormat("en", {
		timeZone: t,
		year: "numeric",
		month: "numeric",
		day: "numeric"
	}).formatToParts(e), r = (e) => Number(n.find(({ type: t }) => t === e)?.value);
	return Date.UTC(r("year"), r("month") - 1, r("day")) / 864e5;
}, Iv = (e, { language: t, locale: n, timeZone: r, now: i }) => {
	let a = new Date(e ?? "");
	if (Number.isNaN(a.getTime())) return "";
	let o = Math.abs(Fv(a, r) - Fv(i, r)), s = o > 6;
	return new Intl.DateTimeFormat(t, {
		timeZone: r,
		...o > 0 && { weekday: "short" },
		...s && {
			day: "numeric",
			month: "short"
		},
		hour: "numeric",
		minute: "2-digit",
		hourCycle: am(n) === "12" ? "h12" : "h23"
	}).format(a);
}, Lv = (e, t) => ({
	dashboardId: t,
	...Pv(e)
}), Rv = (e, t) => !!(e && t) && e?.uploadId === t?.uploadId && e?.expiresAt === t?.expiresAt, zv = ({ news: e, isListening: t }) => t ? e : void 0, Bv = ({ delivery: e, isReplaced: t }, n) => t ? !0 : e.status === "sending" ? !1 : !n || e.status !== "queued" && ![n.latest, n.ended].some((t) => t?.status === "delivered" && !Rv(t, e)), Vv = (e) => {
	let { answer: t } = e;
	return t && !Bv(t, zv(e)) ? {
		...e,
		answer: void 0
	} : e;
}, Hv = (e = [], t) => {
	let n = e.some((e) => Rv(e, t));
	return t && n && t.status !== "queued" ? t : void 0;
}, Uv = (e, t) => {
	let { latest: n, waiting: r } = t, i = t.ended ?? Hv(e.seenWaiting, n) ?? (Rv(n, e.news?.latest) ? e.ended : void 0);
	return Vv({
		...e,
		news: t,
		isListening: !0,
		seenWaiting: r,
		ended: i
	});
}, Wv = (e) => ({
	...e,
	isListening: !1
}), Gv = (e) => ({
	...e,
	answer: void 0,
	ended: void 0,
	closed: void 0
}), Kv = (e, t) => {
	let { delivery: n } = t, r = n.status === "queued" && !zv(e);
	return Vv({
		...e,
		answer: t,
		seenWaiting: r ? [n] : e.seenWaiting,
		sent: t
	});
}, qv = (e) => {
	if (e.answer) return e.answer.delivery;
	let [t] = (zv(e)?.waiting ?? []).toSorted((e, t) => t.uploadId - e.uploadId);
	return Rv(t, e.closed) ? void 0 : t ?? e.ended;
}, Jv = (e) => {
	let t = qv(e), n = t?.status === "queued" && !e.answer?.isReplaced ? t : e.closed;
	return e.answer ? {
		...e,
		answer: void 0,
		closed: n
	} : {
		...e,
		ended: void 0,
		closed: n
	};
}, Yv = (e, t) => {
	let n = A.delivery;
	return e.dashboardName ? e.dashboardId === t ? n.own : n.other(e.dashboardName) : n.card;
}, Xv = (e, t) => {
	let n = Yv(e, t.dashboardId);
	switch (e.status) {
		case "delivered": {
			let r = Iv(e.settledAt, t);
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
}, Zv = (e, t, n) => {
	let r = A.delivery;
	if (t.answer?.isReplaced) {
		let { replaced: t } = Yv(e, n.dashboardId);
		return {
			type: "info",
			text: t
		};
	}
	if (e.status === "queued") {
		let t = Iv(e.expiresAt, n), { waiting: r } = Yv(e, n.dashboardId);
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
	} : Xv(e, n);
}, Qv = (e, t) => {
	let n = qv(e);
	if (!n) return;
	let { type: r, text: i } = Zv(n, e, t), a = zv(e)?.latest, o = Rv(e.sent?.delivery, n) ? e.sent?.sourcePrompts ?? [] : [], s = [i];
	return n.status === "queued" && !e.answer?.isReplaced && a?.status === "delivered" && s.push(A.delivery.replacesNewer), o.length > 0 && n.status !== "dropped" && s.push(A.delivery.asksForSources(o.join(", "))), {
		type: r,
		text: s.join(". ")
	};
}, $v = (e, t, n) => Qv(Kv({}, n), Lv(e, t)) ?? {
	type: "info",
	text: A.delivery.unconfirmed
}, ey = class {
	constructor(e) {
		this.forget = () => this.giveUp(!1), this.subscribe = () => {
			if (!this.connection) return;
			this.end();
			let e = { isWanted: !0 };
			this.granted = e, this.listener.ask(this.connection, (t) => {
				e.isWanted && this.listener.tell(t);
			})?.then((t) => {
				let n = () => void t().catch(() => void 0);
				e.isWanted ? e.end = n : n();
			}).catch(() => {
				e.isWanted && this.giveUp(!0);
			});
		}, this.listener = e;
	}
	get isStarted() {
		return this.connection !== void 0;
	}
	start(e) {
		this.connection || (this.connection = e, e.addEventListener("disconnected", this.forget), e.addEventListener("ready", this.subscribe), this.subscribe());
	}
	stop() {
		this.connection && (this.connection.removeEventListener("disconnected", this.forget), this.connection.removeEventListener("ready", this.subscribe), this.connection = void 0, this.end());
	}
	askAgain() {
		this.granted || this.subscribe();
	}
	end() {
		let { granted: e } = this;
		this.forget(), e?.end?.();
	}
	giveUp(e) {
		this.granted && (this.granted.isWanted = !1), this.granted = void 0, this.listener.ended(e);
	}
}, ty = 5e3, ny = class {
	constructor(e) {
		this.state = {}, this.subscription = new ey({
			ask: (e, t) => this.subject && Ug(e, this.subject.deviceId, t),
			tell: (e) => this.change(Uv(this.state, e)),
			ended: () => this.change(Wv(this.state))
		}), this.onChange = e;
	}
	follow(e, t) {
		let n = t?.display.deviceId, r = t && n ? {
			dashboardId: t.id,
			deviceId: n
		} : void 0;
		this.isAbout(r) || this.leave(), !(!e || !r || this.subscription.isStarted) && (this.subject = r, this.subscription.start(e.connection));
	}
	pause() {
		this.subscription.isStarted && (this.subscription.stop(), this.hideAnswer());
	}
	beginSend() {
		let { subject: e } = this, t = () => this.isAbout(e);
		return this.subscription.askAgain(), this.change(Gv(this.state)), {
			isWanted: t,
			answer: (e) => {
				t() && this.showAnswer(e);
			}
		};
	}
	close() {
		this.change(Jv(this.state));
	}
	message(e) {
		if (!e || !this.subject) return;
		let t = Lv(e, this.subject.dashboardId);
		return Qv(this.state, t);
	}
	isAbout(e) {
		return this.subject?.dashboardId === e?.dashboardId && this.subject?.deviceId === e?.deviceId;
	}
	leave() {
		this.pause(), this.subject = void 0, this.state = {};
	}
	showAnswer(e) {
		this.hideAnswer(), this.change(Kv(this.state, e)), this.answerTimer = setTimeout(() => this.hideAnswer(), ty);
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
}, ry = {}, iy = () => {
	let e = Th(), t = ry.source?.isPointer;
	return () => {
		e && (ry.source ? ry.source.moveTo(e, t) : e.focus({ preventScroll: !0 }));
	};
}, ay = class {
	constructor(e) {
		this.fromPointer = !1, this.lastInput = "key", this.onPointerDown = () => {
			this.fromPointer = !0, this.lastInput = "pointer";
		}, this.onKeyDown = () => {
			let e = Th();
			this.lastInput === "key" && e !== this.focusBeforeKey && (this.fromPointer = !1), this.lastInput = "key", this.focusBeforeKey = e;
		}, e.addController(this);
	}
	hostConnected() {
		ry.source = this, window.addEventListener("pointerdown", this.onPointerDown, !0), window.addEventListener("keydown", this.onKeyDown, !0);
	}
	hostDisconnected() {
		ry.source === this && (ry.source = void 0), window.removeEventListener("pointerdown", this.onPointerDown, !0), window.removeEventListener("keydown", this.onKeyDown, !0);
	}
	get isPointer() {
		return this.fromPointer;
	}
	moveTo(e, t = this.fromPointer) {
		e.focus({ preventScroll: !0 }), this.focusBeforeKey = e, this.fromPointer = t;
	}
}, oy = (e) => e.entities.length > 0 || e.slots.length > 0, sy = (e) => oy(e) || e.templates.length > 0 || e.unclearWidgets.length > 0 || e.tooMany, cy = ({ offers: e }, t) => {
	if (t.length === 0) return;
	let [n, ...r] = t.map((t) => new Set(e[t]));
	return [...n].filter((e) => r.every((t) => t.has(e)));
}, ly = (e) => [...new Set(e.map(({ name: e }) => e))], uy = (e, t) => {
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
}, dy = (e, { id: t, chosen: n }) => {
	let r = { ...e.entities };
	return n === void 0 || n === t ? delete r[t] : r[t] = n, {
		...e,
		entities: r
	};
}, fy = (e, { id: t, chosen: n }) => {
	let r = { ...e.slots };
	return n.length === 0 ? delete r[t] : r[t] = n, {
		...e,
		slots: r
	};
}, py = {
	dashboardId: null,
	automatic: !1,
	minimumMinutes: null,
	longestMinutes: null,
	quietHours: null
}, my = 60, hy = 1440, gy = [
	1,
	2,
	5,
	10,
	15,
	20,
	30,
	45
].concat([
	1,
	2,
	3,
	4,
	6,
	8,
	12,
	24
].map((e) => e * my)), _y = [
	5,
	10,
	15,
	20,
	30,
	45
].concat([
	1,
	2,
	3,
	4,
	6,
	8,
	12
].map((e) => e * my), [
	1,
	2,
	3,
	4,
	5,
	6,
	7
].map((e) => e * hy)), vy = 15, yy = ({ schedule: e }) => e ?? py, by = (e) => {
	let { minimumMinutes: t, longestMinutes: n } = yy(e), r = t ?? e.defaults.minimumMinutes, i = n ?? e.defaults.longestMinutes;
	return {
		shortest: r,
		longest: Math.max(r, i)
	};
}, xy = (e) => e.power !== "external" && by(e).shortest < vy, Sy = (e, t) => {
	let n = yy(e), r = {
		...e.error && py,
		...t
	};
	t.dashboardId && n.dashboardId === null && (r.automatic = !0);
	let { minimumMinutes: i } = t;
	if (i !== void 0 && n.longestMinutes !== null) {
		let t = i ?? e.defaults.minimumMinutes;
		n.longestMinutes < t && (r.longestMinutes = t);
	}
	return r;
}, Cy = [{
	unit: "day",
	minutes: hy
}, {
	unit: "hour",
	minutes: my
}], wy = (e, t) => {
	let n = Cy.find((t) => e % t.minutes === 0);
	return new Intl.NumberFormat(t, {
		style: "unit",
		unit: n?.unit ?? "minute",
		unitDisplay: "long"
	}).format(e / (n?.minutes ?? 1));
}, Ty = (e, t, n, r) => {
	let i = new Set(e);
	t !== null && i.add(t);
	let a = [...i].toSorted((e, t) => e - t);
	return [{
		value: null,
		label: A.displays.byDefault(wy(n, r))
	}, ...a.map((e) => ({
		value: e,
		label: wy(e, r)
	}))];
}, Ey = (e, t) => Ty(gy, yy(e).minimumMinutes, e.defaults.minimumMinutes, t), Dy = (e, t) => {
	let { shortest: n } = by(e);
	return Ty(_y.filter((e) => e >= n), yy(e).longestMinutes, Math.max(n, e.defaults.longestMinutes), t);
}, Oy = ({ dashboards: e, broken: t }, n) => [...e, ...t].find(({ id: e }) => e === n)?.name, ky = ({ display: e }, { deviceId: t, width: n, height: r }) => e.deviceId === t ? !0 : n === null || r === null ? !1 : nm(tm({
	width: n,
	height: r
}, e.rotation), e), Ay = (e, t, n) => {
	let r = A.displays, i = Oy(t, n);
	if (i === void 0) return r.deleted;
	let a = t.dashboards.find(({ id: e }) => e === n);
	return a ? a.status === "ready" ? e.width !== null && !ky(a, e) ? r.otherSize(i) : i : r.draft(i) : r.broken(i);
}, jy = (e, t) => {
	let { dashboardId: n } = yy(e), r = t.dashboards.filter((t) => t.id !== n && t.status === "ready" && ky(t, e)).map(({ id: e, name: t }) => ({
		value: e,
		label: t
	}));
	return n === null ? r : [{
		value: n,
		label: Ay(e, t, n)
	}, ...r];
}, My = /* @__PURE__ */ new Set(["uploading", "queued_picture"]), Ny = (e, t) => {
	let n = A.displays.waiting;
	return e === "minimum_interval" ? n.minimum_interval(t) : Object.hasOwn(n, e) ? n[e] : n.unknown;
}, Py = (e, t, n) => {
	let { pending: r } = e, { dashboardId: i, automatic: a } = yy(e), { shortest: o, longest: s } = by(e);
	if (!r) return a ? A.displays.whenNeeded(wy(s, n.language)) : void 0;
	let { waiting: c } = A.displays, l = My.has(r.reason) ? "" : Iv(r.sendAt, n), u = r.dashboardId === i ? void 0 : Oy(t, r.dashboardId);
	return [
		...l ? [c.at(l)] : [],
		...u ? [c.other(u)] : [],
		Ny(r.reason, wy(o, n.language))
	].join(" ");
}, Fy = (e, t, n) => {
	let { automatic: r, dashboardId: i } = yy(e);
	if (!(!r || i === t)) return n.find(({ id: e, status: t }) => e === i && t === "ready")?.name;
}, Iy = (e, t) => {
	let n = yy(e);
	return n.automatic && n.dashboardId === t;
}, Ly = (e) => Object.hasOwn(A.displays.failures, e), Ry = (e) => {
	let { failures: t, noAnswer: n, changeFailed: r } = A.displays;
	if (Kh(e)) return n;
	let i = Wh(e) ?? "";
	return Ly(i) ? t[i] : H(e, r);
}, zy = {
	entities: {},
	slots: {}
}, By = (e, t, n, r = nh(t.display, n)) => ({
	id: e,
	step: "display",
	draft: {
		...t,
		display: r
	},
	displayRound: 0,
	choices: zy,
	choicesFor: "",
	error: ""
}), Vy = ({ step: e }) => e === "display" ? 1 : e === "send" ? 3 : 2, Hy = ({ work: e }) => e === "storing" || e === "sending", Uy = ({ questions: e }) => e !== void 0 && sy(e.entities), Wy = ({ questions: e }) => e !== void 0 && oy(e.entities), Gy = (e) => e.step === "sources" ? "starter" : e.step === "send" ? Uy(e) ? "sources" : "starter" : "display", Ky = ({ starter: e, draft: t }) => e !== void 0 && Tv(e, t), qy = (e, t) => ({
	...e,
	draft: {
		...e.draft,
		display: t
	}
}), Jy = (e) => {
	let { display: t } = e.draft;
	return t.deviceId ? qy(e, nh(t, [])) : e;
}, Yy = (e, t) => !ch(e, [t]) && e.palette === t.palette, Xy = (e, t, n) => {
	let { display: r } = e.draft, i = t.find(({ id: e }) => e === r.deviceId), a = !n && t.length > 0;
	return (r.deviceId ? i !== void 0 && Yy(r, i) : !a) ? e : {
		...qy(e, i ? $m(r, i) : nh(r, t)),
		step: "display",
		displayRound: e.displayRound + 1
	};
}, Zy = (e, t) => {
	if (!t) return {
		...e,
		starter: t
	};
	let n = t.id === e.choicesFor;
	return {
		...e,
		starter: t,
		choices: n ? e.choices : zy,
		choicesFor: t.id
	};
}, Qy = ({ step: e, picture: t, work: n, stored: r }) => e === "send" && !t && !n && !r, $y = (e) => e.step === "send" && !e.stored && !Hy(e) && Wy(e), eb = ({ result: e, isSendUnsure: t }) => !e || t === !0, tb = ({ draft: e }) => {
	let { display: t } = e, n = !gm(t);
	return t.deviceId ? [{ action: "without-display" }, {
		action: "next",
		isMain: !0
	}] : [{
		action: "without-display",
		isMain: !0,
		isDisabled: n
	}];
}, nb = (e) => {
	let { draft: t, stored: n, result: r, picture: i } = e, a = Hy(e);
	if (r) {
		let t = {
			action: "try-again",
			isDisabled: a
		};
		return [
			...eb(e) || e.keepError ? [t] : [],
			{ action: "open" },
			{
				action: "done",
				isMain: !0
			}
		];
	}
	if (n && !a) return [{ action: "open" }, {
		action: "try-again",
		isMain: !0
	}];
	let o = {
		action: "back",
		isDisabled: a
	};
	return t.display.deviceId ? [
		o,
		{
			action: "keep",
			isDisabled: a
		},
		{
			action: "send",
			isMain: !0,
			isDisabled: a || !i
		}
	] : [o, {
		action: "keep",
		isMain: !0,
		isDisabled: a
	}];
}, rb = (e) => {
	switch (e.step) {
		case "display": return tb(e);
		case "starter": return [
			{ action: "back" },
			{ action: "empty" },
			{
				action: "next",
				isMain: !0,
				isDisabled: !Ky(e)
			}
		];
		case "sources": return [
			{ action: "back" },
			...Wy(e) ? [{ action: "skip-sources" }] : [],
			{
				action: "next",
				isMain: !0
			}
		];
		case "send": return nb(e);
	}
}, ib = (e, t) => t === "redraw" ? Qy(e) : t === "look-again" ? e.step === "display" : t === "choose-sources" ? $y(e) : rb(e).some((e) => e.action === t && !e.isDisabled), ab = (e) => Kh(e) ? {
	result: {
		type: "warning",
		text: A.guide.maybeSentHint
	},
	error: "",
	isSendUnsure: !0
} : { error: H(e, A.app.sendFailed) }, ob = ({ name: e }, { isListOld: t }) => {
	let { maybeStored: n, maybeStoredListOld: r } = A.guide;
	return {
		type: "warning",
		text: (t ? r : n)(e)
	};
}, sb = ({ name: e }, t) => {
	let n = A.guide, r = H(t, A.app.createFailed), i = [n.notStored(e)];
	return Jh(t) || i.push(n.reason(r)), {
		type: "error",
		text: i.join(" ")
	};
}, cb = ({ name: e }, { result: t, error: n }) => {
	let r = A.guide;
	return t ? {
		type: t.type,
		text: r.resultOf(e, t.text)
	} : {
		type: "error",
		text: r.savedNotSent(e, n)
	};
}, lb = (e, t) => A.displays.guide.notKept(e, t), ub = (e, t, n) => n ? {
	type: e.type === "error" ? "error" : "warning",
	text: `${e.text.replace(/\.$/, "")}. ${lb(t, n)}`
} : e, db = "opendisplay_studio.guide_closed", fb = () => {
	try {
		return window.localStorage.getItem(db) !== null;
	} catch {
		return !1;
	}
}, pb = () => {
	try {
		window.localStorage.setItem(db, "1");
	} catch {}
}, mb = class {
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
			this.guide = By(this.lastId, n, t, e);
		} else Hy(n) || (this.guide = Xy(n, t, this.hadDevices));
		this.hadDevices = t.length > 0, this.isOpen = !0, this.owner.changed(), this.drawAgain();
	}
	close() {
		pb(), this.isOpen = !1;
		let { guide: e } = this;
		e?.stored ? this.guide = void 0 : e && !Hy(e) && this.go({}), this.owner.changed(), this.owner.closed();
	}
	act(e) {
		let { guide: t } = this;
		if (!(!t || !ib(t, e))) switch (e) {
			case "without-display":
				this.guide = Jy(t), this.go({ step: "starter" });
				break;
			case "back":
				this.go({ step: Gy(t) });
				break;
			case "next":
				this.goOn(t);
				break;
			case "empty":
				this.end(), this.owner.startEmpty(t.draft.display);
				break;
			case "skip-sources":
				this.change({ choices: zy }), this.prepare();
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
		this.guide &&= qy(this.guide, e), this.go({});
	}
	useStarter(e) {
		let { guide: t } = this;
		t && (this.guide = Zy(t, e), Ky(t) && e?.id === t.starter?.id ? this.owner.changed() : this.go({}));
	}
	chooseEntity(e) {
		let { guide: t } = this;
		if (!t) return;
		let { id: n, chosen: r } = e;
		this.change({ choices: dy(t.choices, {
			id: n,
			chosen: r
		}) });
	}
	chooseForSlot(e) {
		let { guide: t } = this;
		t && this.change({ choices: fy(t.choices, e) });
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
		this.guide = Xy(t, n, this.hadDevices), this.hadDevices = n.length > 0;
		let r = n.filter(({ id: t }) => !e.has(t));
		this.change({ found: r.map(({ name: e }) => e) });
	}
	async goOn(e) {
		e.work !== "reading" && (e.step === "display" ? this.go({ step: "starter" }) : e.step === "sources" ? await this.prepare() : Ky(e) && await this.askForSources(e.starter));
	}
	async askForSources(e) {
		if (!e) return;
		let t = await this.ask("reading", (t) => Yg(t, e.file), jv);
		t && (this.change({ questions: t }), sy(t.entities) ? this.go({ step: "sources" }) : await this.prepare());
	}
	async prepare() {
		let { starter: e, choices: t, draft: n } = this.guide ?? {};
		if (!e || !t || !n) return;
		let r = await this.ask("reading", (r) => Av(r, e, {
			colorMap: {},
			leaveOut: [],
			...t
		}, n, this.owner.dashboards()), jv);
		r && (this.go({
			step: "send",
			prepared: r
		}), await this.draw());
	}
	async draw(e = "") {
		let { prepared: t } = this.guide ?? {};
		if (!t) return;
		this.change({ picture: void 0 });
		let n = this.ask("drawing", (e) => zg(e, t), (e) => H(e, A.app.previewFailed));
		e && this.change({ error: e });
		let r = await n;
		r && this.change({
			picture: r,
			error: e
		});
	}
	drawAgain() {
		let { guide: e } = this;
		if (e?.step !== "send" || !e.prepared || Hy(e)) return;
		let { prepared: t, error: n } = e, r = wm(t, this.owner.dashboards(), t.language);
		this.change({ prepared: {
			...t,
			name: r
		} }), this.draw(n);
	}
	async sendFirstDashboard(e) {
		let t = e.stored ?? await this.store(e, "ready");
		if (!t) return;
		let n = e.isKept ? "" : await this.keepUpToDate(e.id, t);
		eb(e) ? await this.send(e.id, t, n) : this.isShown(e.id) ? this.change({ work: void 0 }) : n && this.owner.tell(this.newsAboutKeeping(t, n));
	}
	newsAboutKeeping(e, t) {
		let n = lb(this.deviceNameOf(e), t);
		return {
			type: "warning",
			text: A.guide.resultOf(e.name, n)
		};
	}
	deviceNameOf({ display: e }) {
		return this.owner.devices().find(({ id: t }) => t === e.deviceId)?.name ?? "";
	}
	async keepUpToDate(e, t) {
		let n = this.owner.hass(), { deviceId: r } = t.display;
		if (!n || !r) return "";
		this.isShown(e) && this.change({ work: "storing" });
		let i = "";
		try {
			await Gg(n, r, {
				dashboardId: t.id,
				automatic: !0
			});
		} catch (e) {
			i = Ry(e);
		}
		return this.isShown(e) && this.change({
			isKept: !i,
			keepError: i
		}), i;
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
				if (n instanceof qh) {
					this.endUnsure(e), this.owner.tell(ob(t, n));
					return;
				}
				let r = H(n, A.app.createFailed), i = this.guide?.id === e;
				if (i && this.change({
					work: void 0,
					error: r
				}), !this.isShown(e)) {
					let e = sb(t, n);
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
	async send(e, t, n) {
		let r = this.owner.hass();
		if (!r) return;
		this.isShown(e) && this.change({
			work: "sending",
			result: void 0,
			isSendUnsure: !1,
			error: ""
		});
		let i;
		try {
			let e = await Hg(r, t);
			i = {
				result: $v(r, t.id, e),
				error: ""
			};
		} catch (e) {
			i = ab(e);
		}
		if (this.isShown(e)) {
			this.change({
				work: void 0,
				...i
			});
			return;
		}
		let a = cb(t, i);
		this.owner.tell(ub(a, this.deviceNameOf(t), n));
	}
}, hb = 100, gb = class {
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
		this.undoStack.push(structuredClone(e)), this.undoStack.length > hb && this.undoStack.shift(), this.redoStack = [];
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
}, _b = (e) => A.warnings.unknown(e.itemName, e.code), vb = (e) => {
	let t = A.warnings, { itemName: n, axis: r, excess: i, required: a, available: o } = e;
	if (r !== "width" && r !== "height") return _b(e);
	switch (e.code) {
		case "content_overflow": return t.contentOverflow[r](n, i);
		case "below_minimum_size": return t.belowMinimumSize[r](n, a, o);
		case "text_overflow": return t.textOverflow[r](n, i);
	}
}, yb = (e) => {
	let t = A.warnings;
	switch (e.code) {
		case "content_overflow":
		case "below_minimum_size":
		case "text_overflow": return e.partsDropped ? t.withDroppedParts(vb(e)) : vb(e);
		case "elements_dropped": return t.elementsDropped(e.itemName);
		case "frame_empty": return t.frameEmpty[e.axis]?.(e.itemName) ?? _b(e);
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
		default: return _b(e);
	}
}, bb = (e) => JSON.stringify(e, [
	"code",
	"itemId",
	"axis",
	"field",
	"source",
	"url",
	"font"
]), xb = (e, t) => {
	let n = s(e.items, t);
	if (!n) return;
	let { parent: r } = n;
	return r ? {
		x: 0,
		y: 0,
		width: r.width,
		height: r.height
	} : an(e);
}, Sb = (e, t, n, r) => {
	let i = s(e.items, t), a = xb(e, t);
	if (!i || !a || i.item.locked) return;
	let o = C(i.item, r), c = Qe(n, "lt"), l = a.x + (a.width - o.width) * c.x, u = a.y + (a.height - o.height) * c.y;
	w(i.item, Math.round(l - o.x), Math.round(u - o.y)), cn(i.item, e.display);
}, Cb = .5, wb = (e, t) => e.x >= -.5 && e.y >= -.5 && e.x + e.width <= t.width + Cb && e.y + e.height <= t.height + Cb, Tb = (e, t) => e.x >= t.width || e.y >= t.height || e.x + e.width <= 0 || e.y + e.height <= 0, Eb = (e, t) => e.width >= t.width && e.height >= t.height, Db = (e, t, n) => {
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
}, Ob = (e, t) => {
	let n = t.itemBounds[e.id];
	if (!n || n.width <= 0 || n.height <= 0) return;
	let r = Bu(e);
	if (r === 0) return n;
	let i = t.itemPivots?.[e.id];
	return Db(n, Hu(n, i && {
		pivot: i,
		box: n
	}), r);
}, kb = (e) => e.kind === "primitive" && e.primitive.type === "debug_grid", Ab = (e, t) => r(e) && t?.kind === "container" && (e.width !== t.width || e.height !== t.height), jb = (e, n, r, i) => {
	let a = (t) => wb(t, e.display) ? !wb(t, n) : !Tb(t, e.display) && Tb(t, n), o = (e, r) => e.flatMap((e, s) => {
		if (kb(e)) return [];
		let c = Ob(e, i), l = c !== void 0 && a(c), u = l ? [e.name.trim() || e.id] : [], d = r[s];
		if (!t(e) || Ab(e, d) || l && Tb(c, n)) return u;
		let f = d?.kind === "container" ? d.children : [];
		return [...u, ...o(e.children, f)];
	});
	return o(e.items, r);
}, Mb = (e, t, n) => {
	let r = po[n].map(({ value: e }) => e), i = e.map(({ source: e }) => [e, t[e]]).filter(([, e]) => r.includes(e));
	return {
		...dg(e),
		...Object.fromEntries(i)
	};
}, Nb = ({ outside: e, moved: t }) => {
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
}, Pb = (e) => e.colors.length > 0 || Nb(e).length > 0, Fb = async (e, { display: t }, { content: n, colorsToMap: r, moved: i }, a) => {
	let o = {
		of: e,
		colors: e.display.palette === t.palette ? [] : r,
		outside: [],
		moved: i
	};
	if (e.mode === "basic" || Eb(t, e.display)) return o;
	let s = await a(e), c = s && jb(e, t, n.items, s);
	return {
		...o,
		outside: c
	};
}, Ib = async (e, t, n) => {
	let { now: r, draw: i, agreed: a } = n, o = r();
	if (!o) return;
	if (!lh(o.display, t.display)) return { content: {} };
	let s = a !== void 0 && Em(a.of, o), c = await Ag(e, {
		...o,
		...t
	}, s ? a.colorMap : void 0);
	if (!r()) return;
	let l = s ? void 0 : await Fb(o, t, c, i), u = r();
	if (!u) return;
	if (!Em(o, u)) return Ib(e, t, n);
	let { content: d } = c;
	return l && Pb(l) ? {
		content: d,
		review: l
	} : { content: d };
}, Lb = (e) => {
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
}, Rb = (e) => Lb(e).length > 0 || e.webAddresses.length > 0, zb = /* @__PURE__ */ new Set([
	"dashboard_changed",
	"not_found",
	"version_not_found"
]), Bb = async (e, t, n) => {
	if (zb.has(Wh(n) ?? "")) try {
		let n = await Mg(e, t);
		return "dashboard" in n ? {
			kind: "newer",
			dashboard: n.dashboard
		} : {
			kind: "broken",
			dashboard: n.brokenDashboard
		};
	} catch (e) {
		if (Wh(e) === "not_found") return { kind: "deleted" };
		throw e;
	}
}, Vb = (e, t) => Wh(e) === "version_not_kept" ? A.versions.notKept : H(e, t), Hb = (e, t) => e.some(({ id: e }) => e === t.id) ? e.map((e) => e.id === t.id ? t : e) : [...e, t], Ub = (e, t) => e.filter(({ id: e }) => e !== t), Wb = ({ dashboards: e, brokenDashboards: t }, n) => ({
	dashboards: Hb(e, n),
	brokenDashboards: Ub(t, n.id)
}), Gb = (e, t, n) => {
	if (n.kind === "newer") return Wb(e, n.dashboard);
	let { dashboards: r, brokenDashboards: i } = e;
	return {
		dashboards: Ub(r, t),
		brokenDashboards: n.kind === "broken" ? Hb(i, n.dashboard) : Ub(i, t)
	};
}, Kb = (e, { id: t, createdAt: n, updatedAt: r }) => ({
	...e,
	id: t,
	createdAt: n,
	updatedAt: r
}), qb = (e, t, n) => ({
	...Kb(e, n),
	name: n.name === t.name ? e.name : n.name
}), Jb = (e, t, n) => e.updatedAt === t.updatedAt ? Kb(qb(n, t, e), n) : e, W = N`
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
`, Yb = N`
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
`, Xb = N`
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
`, Zb = N`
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
`, Qb = N`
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
`, $b = N`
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
`, ex = N`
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
`, tx = (e, t) => typeof t == "object" && t && !Array.isArray(t) ? Object.fromEntries(Object.entries(t).sort(([e], [t]) => e < t ? -1 : 1)) : t, nx = (e) => JSON.stringify(e, tx), rx = "opendisplay-studio-dashboard", ix = 2, ax = (e) => {
	let { name: t, mode: n, language: r, timeFormat: i, layout: a, items: o } = e;
	return {
		format: rx,
		version: ix,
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
}, ox = (e) => Ih(ax(e)), sx = (e) => new File([e], "dashboard.yaml", { type: "application/yaml" }), cx = (e, t, n) => {
	let { dashboard: r } = ax({
		...t,
		name: n
	});
	return gc(e) && nx(e.dashboard) === nx(r);
}, lx = (e, t) => nm(tm(e, e.rotation), tm(t, t.rotation)), ux = (e, t, n) => {
	let { deviceId: r, profileId: i } = e.display, a = lx(e.display, t.display);
	return e.display = {
		...t.display,
		deviceId: r
	}, a || (e.display.deviceId = null, t.display.profileId === i && (e.display.profileId = "custom")), t.name !== n.trim() && (e.name = t.name), e.language = t.language ?? e.language, e.items = t.items, t.timeFormat ? e.timeFormat = t.timeFormat : delete e.timeFormat, t.layout ? e.layout = t.layout : delete e.layout, e;
}, dx = (e, t) => {
	let n = new Map(t.map(({ id: e, uses: t }) => [e, t]));
	return e.filter(({ id: e, uses: t }) => !t.every((t) => n.get(e)?.includes(t)));
}, fx = (e) => ({
	missingWidgets: [],
	missingFonts: [],
	webAddresses: e,
	gridLost: !1
}), px = (e) => {
	switch (Wh(e)) {
		case "file_is_basic":
		case "file_is_advanced": return A.app.modeIsFixed;
		case "address_stays": return A.yaml.addressStays;
		default: return Sg(e);
	}
}, mx = (e) => ({
	message: px(e),
	line: e instanceof Lh ? e.line : void 0
}), hx = (e) => nx(e) ?? "", gx = (e, t) => `${e}@${t}`, _x = (e, t) => e.length === 0 ? [] : [e.slice(0, t), ..._x(e.slice(t), t)], vx = class {
	constructor() {
		this.catalog = [], this.seen = /* @__PURE__ */ new Map(), this.answers = /* @__PURE__ */ new Map();
	}
	useCatalog(e) {
		this.catalog = e, this.answers = /* @__PURE__ */ new Map();
		for (let t of e) this.seen.set(gx(t.id, t.version), t);
	}
	definitionOf({ type: e, version: t }) {
		return this.catalog.find(({ id: t }) => t === e) && this.seen.get(gx(e, t));
	}
	outdated(e) {
		let t = /* @__PURE__ */ new Map();
		for (let { items: n } of e) for (let e of l(n)) {
			if (e.kind !== "widget" || !this.isOutdated(e.widget)) continue;
			let n = hx(e.widget);
			this.answerFor(n) || t.set(n, e.widget);
		}
		return [...t.values()];
	}
	unasked(e) {
		return this.outdated(e).filter((e) => !this.answers.has(hx(e)));
	}
	async ask(e, t) {
		let { answers: n } = this;
		for (let t of e) n.set(hx(t), void 0);
		let r = _x(e, 256);
		return (await Promise.allSettled(r.map(async (e) => {
			let r = await t(e);
			e.forEach((e, t) => n.set(hx(e), r[t]));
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
		return this.outdated([e]).map((e) => this.answers.get(hx(e))?.error).find((e) => e !== void 0);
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
		let t = this.answerFor(hx(e.widget));
		return t ? {
			...e,
			widget: structuredClone(t)
		} : e;
	}
}, yx = Gf(class extends Kf {
	constructor(e) {
		if (super(e), e.type !== Wf.ATTRIBUTE || e.name !== "class" || e.strings?.length > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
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
		return bf;
	}
}), { I: bx } = Pf, xx = (e) => e, Sx = (e) => e.strings === void 0, Cx = () => document.createComment(""), wx = (e, t, n) => {
	let r = e._$AA.parentNode, i = t === void 0 ? e._$AB : t._$AA;
	if (n === void 0) n = new bx(r.insertBefore(Cx(), i), r.insertBefore(Cx(), i), e, e.options);
	else {
		let t = n._$AB.nextSibling, a = n._$AM, o = a !== e;
		if (o) {
			let t;
			n._$AQ?.(e), n._$AM = e, n._$AP !== void 0 && (t = e._$AU) !== a._$AU && n._$AP(t);
		}
		if (t !== i || o) {
			let e = n._$AA;
			for (; e !== t;) {
				let t = xx(e).nextSibling;
				xx(r).insertBefore(e, i), e = t;
			}
		}
	}
	return n;
}, Tx = (e, t, n = e) => (e._$AI(t, n), e), Ex = {}, Dx = (e, t = Ex) => e._$AH = t, Ox = (e) => e._$AH, kx = (e) => {
	e._$AR(), e._$AA.remove();
}, Ax = Gf(class extends Kf {
	constructor() {
		super(...arguments), this.key = F;
	}
	render(e, t) {
		return this.key = e, t;
	}
	update(e, [t, n]) {
		return t !== this.key && (Dx(e), this.key = t), n;
	}
}), jx = 2, K = (e, t) => t === "x" ? e.x : e.y, Mx = (e, t) => t === "x" ? e.width : e.height, Nx = (e, t) => {
	let n = K(e, t), r = Mx(e, t);
	return [
		n,
		n + r / 2,
		n + r
	];
}, Px = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of Nx(t, n)) Nx(e, n).forEach((e, t) => {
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
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r.push(...Ix(e, t.siblings, n)), r.sort(Rx)[0];
}, Fx = (e, t, n) => K(e, n) < K(t, n) + Mx(t, n) && K(t, n) < K(e, n) + Mx(e, n), Ix = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => Fx(t, e, r)), a = [];
	for (let t of i) for (let r of i) {
		let i = K(r, n) - (K(t, n) + Mx(t, n)) - Mx(e, n);
		if (i < 0) continue;
		let o = K(t, n) + Mx(t, n) + i / 2, s = Math.abs(o - K(e, n));
		s <= 8 && a.push({
			offset: Math.round(o - K(e, n)),
			distance: s,
			source: "spacing"
		});
	}
	return a;
}, Lx = (e) => e.distance - (e.source === "parent" ? jx : 0), Rx = (e, t) => Lx(e) - Lx(t) || Number(t.source === "parent") - Number(e.source === "parent"), zx = (e, t, n) => ({
	dx: Bx(e, t, "x", n),
	dy: Bx(e, t, "y", n)
}), Bx = (e, t, n, r) => {
	let i = Px(e, t, n), a = r?.[n];
	if (a) {
		let t = Nx(e, n)[a.own], r = Math.abs(a.line - t);
		if (r <= 12 && (!i || i.distance >= r)) return Math.round(a.line - t);
	}
	return r && (i?.source === "parent" && i.own !== void 0 && i.line !== void 0 ? r[n] = {
		own: i.own,
		line: i.line
	} : delete r[n]), i?.offset ?? 0;
}, Vx = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of Nx(t, n)) {
			let t = Math.abs(o - e);
			t <= i && r.push({
				offset: Math.round(o - e),
				distance: t,
				source: a
			});
		}
	};
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r;
}, Hx = (e, t, n) => {
	let [r, i] = n === "x" ? ["w", "e"] : ["n", "s"];
	if (t.includes(r)) return K(e, n);
	if (t.includes(i)) return K(e, n) + Mx(e, n);
}, Ux = (e, t, n) => {
	let r = (r) => {
		let i = Hx(e, t, r);
		return i === void 0 ? 0 : Vx(i, n, r).sort(Rx)[0]?.offset ?? 0;
	};
	return {
		dx: r("x"),
		dy: r("y")
	};
}, Wx = .5, Gx = (e, t) => {
	let n = [], r = [...t.siblings, t.parent];
	for (let t of ["x", "y"]) {
		let i = t === "x" ? "y" : "x";
		for (let a of Nx(e, t)) {
			let o = r.filter((e) => Nx(e, t).some((e) => Math.abs(e - a) <= Wx));
			if (o.length === 0) continue;
			let s = [e, ...o].map((e) => [K(e, i), K(e, i) + Mx(e, i)]);
			n.push({
				axis: t,
				position: a,
				from: Math.min(...s.map(([e]) => e)),
				to: Math.max(...s.map(([, e]) => e))
			});
		}
	}
	return Jx(n);
}, Kx = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => Fx(t, e, r)), a = (e) => K(e, n) + Mx(e, n);
	return {
		before: i.filter((t) => a(t) <= K(e, n)).sort((e, t) => a(t) - a(e))[0],
		after: i.filter((t) => K(t, n) >= K(e, n) + Mx(e, n)).sort((e, t) => K(e, n) - K(t, n))[0]
	};
}, qx = (e, t) => {
	let n = [];
	for (let r of ["x", "y"]) {
		let { before: i, after: a } = Kx(e, t, r);
		if (!i || !a) continue;
		let o = K(i, r) + Mx(i, r), s = K(a, r), c = K(e, r) - o, l = s - (K(e, r) + Mx(e, r));
		if (Math.abs(c - l) > 3) continue;
		let u = r === "x" ? "y" : "x", d = K(e, u) + Mx(e, u) / 2;
		n.push({
			axis: r,
			from: o,
			to: K(e, r),
			across: d
		}, {
			axis: r,
			from: K(e, r) + Mx(e, r),
			to: s,
			across: d
		});
	}
	return n;
}, Jx = (e) => e.filter((t, n) => e.findIndex((e) => e.axis === t.axis && Math.abs(e.position - t.position) <= Wx) === n), Yx = (e, t, n) => n?.absolute ? {
	x: n.x,
	y: n.y,
	width: n.width,
	height: n.height
} : p(C(e, n), t), Xx = (e, t) => e.arranged ? ie(e, t) : Yx(e.item, e.offset, t(e.item)), Zx = (e, t) => e.arranged && (t.width <= 0 || t.height <= 0), Qx = (e, t, n) => t.flatMap((t) => {
	let r = s(e.items, t);
	return r ? [{
		original: structuredClone(r.item),
		offset: r.offset,
		measured: n(r.item)
	}] : [];
}), $x = (e) => su(e.map((e) => p(C(e.original, e.measured), e.offset))), eS = (e, t, n, r) => p(C(t, n && e.kind === "primitive" && t.kind === "primitive" ? xt(e.primitive, t.primitive, n) : n), r), tS = (e, t, n, r, i, a, o) => {
	let s = a.offset ?? {
		x: 0,
		y: 0
	}, c = (r, o, s) => hn(e, {
		mode: "resize",
		handle: t,
		shiftKey: n
	}, r, o, i, {
		...a,
		snapEnabled: s
	}), l = (t) => eS(e, t, a.measured, s), u = c(r.dx, r.dy, a.snapEnabled);
	if (!o || !a.snapEnabled) return {
		item: u,
		guides: []
	};
	let d = l(u), f = Ux(d, t, o);
	if (f.dx === 0 && f.dy === 0) return {
		item: u,
		guides: Gx(d, o)
	};
	let p = l(e), m = (e) => (Hx(d, t, e) ?? 0) - (Hx(p, t, e) ?? 0), h = c(m("x") + f.dx, m("y") + f.dy, !1);
	return {
		item: h,
		guides: Gx(l(h), o)
	};
}, nS = (e, t, n, r) => {
	let i = s(e.items, n);
	if (!i) return;
	let a = i.parent?.id, o = ne(e.items).filter((e) => e.parent?.id === a).filter((e) => !e.item.hidden).filter((e) => !t.includes(e.item.id)).map((e) => p(C(e.item, r(e.item)), e.offset)), c = i.parent ? rS(e, i.parent.id) : an(e);
	return c ? {
		siblings: o,
		parent: c
	} : void 0;
}, rS = (e, n) => {
	let r = s(e.items, n);
	return r && t(r.item) ? p(C(r.item), r.offset) : void 0;
}, iS = (e, t, n, r, i, a, o, s) => {
	let c = e.find((e) => e.original.id === t);
	if (!c) return [];
	let l = hn(c.original, { mode: "move" }, n, r, i, {
		snapEnabled: a,
		offset: c.offset,
		measured: c.measured
	}), u = C(c.original, c.measured), d = C(l, c.measured), f = d.x - u.x, p = d.y - u.y;
	if (o && a && !c.original.locked) {
		let t = $x(e), i = zx({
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
}, aS = (e, t, n) => {
	let r = e.flatMap((e) => {
		let n = t.find((t) => t.id === e.original.id);
		return n ? [p(C(n, e.measured), e.offset)] : [];
	});
	return r.length > 0 ? Gx(su(r), n) : [];
}, oS = (e, t, n) => {
	let r = e.flatMap((e) => {
		let n = t.find((t) => t.id === e.original.id);
		return n ? [p(C(n, e.measured), e.offset)] : [];
	});
	return r.length > 0 ? qx(su(r), n.siblings) : [];
}, sS = (e, t, n) => {
	let r = ne(e.items).find((e) => e.item.id === t);
	return r && Xx(r, n);
}, cS = (e, t, n) => {
	let r = t.flatMap((t) => sS(e, t, n) ?? []);
	return r.length > 0 ? su(r) : void 0;
}, lS = (e, n, r, i) => {
	let a = r ? s(e.items, r)?.item : void 0, o = a && t(a) ? a.id : void 0;
	return ne(e.items).filter((e) => (e.parent?.id ?? void 0) === o).filter((e) => !e.item.hidden).filter((e) => {
		let t = Xx(e, i);
		return !t || Zx(e, t) ? !1 : h(t, n);
	}).map((e) => e.item.id);
}, uS = (e, t) => ({
	x: Math.min(e.x, t.x),
	y: Math.min(e.y, t.y),
	width: Math.abs(t.x - e.x),
	height: Math.abs(t.y - e.y)
}), dS = (e) => {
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
var fS = 4, pS = (e) => ({
	left: `${e.x}px`,
	top: `${e.y}px`,
	width: `${e.width}px`,
	height: `${e.height}px`
}), mS = class extends I {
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
		let n = new Set(e.regions.map((e) => e.id)), r = l_(t);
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
		if (!(!this.corner || !this.hover)) return I_(this.corner, this.hover);
	}
	isInJoin(e) {
		let t = this.joining;
		return t ? e.row >= t.row && e.row < t.row + t.rowSpan && e.column >= t.column && e.column < t.column + t.columnSpan : !1;
	}
	isInJoinedRegion(e, t) {
		let n = F_(t, e);
		return n !== void 0 && (n.rowSpan > 1 || n.columnSpan > 1);
	}
	joinIsInvalid(e) {
		let t = this.joining;
		return !t || !this.hover || this.isCorner(this.hover) ? !1 : !U_(e, t);
	}
	onCellClick(e, t) {
		if (!this.framesMatchLayout()) return;
		let n = F_(t, e);
		if (!this.corner) {
			this.corner = e, n && U(this, "region-select", { regionId: n.id });
			return;
		}
		let r = I_(this.corner, e);
		if (r.rowSpan === 1 && r.columnSpan === 1) {
			this.stopJoining();
			return;
		}
		U_(t, r) && (this.stopJoining(), U(this, "regions-merge", { rectangle: r }));
	}
	onCellDoubleClick(e, t) {
		if (!this.framesMatchLayout()) return;
		let n = F_(t, e);
		n && G_(t, n) && (this.stopJoining(), U(this, "region-break-up", { regionId: n.id }));
	}
	cancelDrag() {
		this.drag || this.stopGesture?.(), this.drag = void 0;
	}
	onSlotPointerDown(e, t) {
		e.button !== 0 || this.movesView(e) || (this.stopGesture?.(), this.stopGesture = dS({
			origin: e,
			threshold: fS,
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
		let n = wh(e.clientX, e.clientY);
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
		!t || !l_(t).includes(e) || U(this, "region-select", { regionId: e });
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
        style=${V(pS(e))}
        aria-label=${A.basic.cell(r.row + 1, r.column + 1)}
        @pointerenter=${() => this.hoverCell(r)}
        @click=${() => this.onCellClick(r, n)}
        @dblclick=${() => this.onCellDoubleClick(r, n)}
      ></button>
    `;
	}
	renderRegionSize(e, t) {
		let n = e.regions.find(({ id: e }) => e === t);
		return !n || p_(e, n) ? F : P`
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
        style=${V(pS(i))}
      >
        <span class="letter">${k_(r)}</span>
        ${this.renderRegionSize(t, n)}
      </div>
    ` : F;
	}
	renderLayoutStep(e, t) {
		let n = this.placed?.layout;
		return P`
      ${n && l_(n).map((t, r) => this.renderOutline(e, n, t, r))}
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
		return $_(this.placed ?? this.dashboard, e);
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
      <div class="ghost" style=${V(pS({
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
        style=${V(pS(e))}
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
      ${e.regions.map((e, t) => this.renderSlot(e, e.id, k_(t)))}
      ${this.renderGhost(e)}
      <div class="only-spoken" role="status">${this.moveMessage}</div>
    `;
	}
	render() {
		let e = this.layout, t = this.frames;
		return !e || !t ? F : this.step === "layout" ? this.renderLayoutStep(t, e) : this.renderWidgetsStep(t);
	}
};
q([R({ attribute: !1 })], mS.prototype, "dashboard", void 0), q([R({ attribute: !1 })], mS.prototype, "frames", void 0), q([R()], mS.prototype, "step", void 0), q([R()], mS.prototype, "selectedRegionId", void 0), q([R()], mS.prototype, "moveMessage", void 0), q([R({ attribute: !1 })], mS.prototype, "focusSource", void 0), q([R({ attribute: !1 })], mS.prototype, "movesView", void 0), q([z()], mS.prototype, "corner", void 0), q([z()], mS.prototype, "hover", void 0), q([z()], mS.prototype, "drag", void 0), mS = q([L("ods-region-layer")], mS);
//#endregion
//#region src/ods-example-badge.ts
var hS = class extends I {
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
hS = q([L("ods-example-badge")], hS);
//#endregion
//#region src/ods-zoom-bar.ts
var gS = [
	.5,
	1,
	2,
	3
], _S = class extends I {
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
        ${gS.map((e) => P`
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
q([R({ type: Number })], _S.prototype, "zoom", void 0), _S = q([L("ods-zoom-bar")], _S);
//#endregion
//#region src/ods-canvas.ts
var vS = 3, yS = 1, bS = (e, t) => ({
	left: `${e.x / t.width * 100}%`,
	top: `${e.y / t.height * 100}%`,
	width: `${e.width / t.width * 100}%`,
	height: `${e.height / t.height * 100}%`
}), xS = [
	"align-left",
	"align-center",
	"align-right",
	"align-top",
	"align-middle",
	"align-bottom"
], SS = ["distribute-horizontal", "distribute-vertical"], CS = [
	"bring-to-front",
	"move-up",
	"move-down",
	"send-to-back"
], J = class extends I {
	constructor(...e) {
		super(...e), this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.snapEnabled = !0, this.alignTo = "selection", this.acceptingDrop = !1, this.canUndo = !1, this.canRedo = !1, this.basicStep = "layout", this.selectedRegionId = "", this.moveMessage = "", this.viewport = sd, this.dropContainerId = "", this.guides = [], this.spacing = [], this.panMode = !0, this.gridVisible = !0, this.spaceHeld = !1, this.changeEnded = Promise.resolve(), this.onSpaceDown = (e) => {
			e.key !== " " || vh(e, this.focusSource.isPointer) || (e.preventDefault(), this.spaceHeld = !0);
		}, this.onSpaceUp = (e) => {
			e.key === " " && this.releaseSpace();
		}, this.releaseSpace = () => {
			this.spaceHeld = !1;
		}, this.movesViewOnStage = (e) => this.startsViewDrag(e, !0), this.measure = (e, t = !1) => {
			if (t) return this.preview?.itemBounds[e.id];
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
		super.connectedCallback(), this.addEventListener("pointerdown", Eh, !0), window.addEventListener("keydown", this.onSpaceDown), window.addEventListener("keyup", this.onSpaceUp), window.addEventListener("blur", this.releaseSpace);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.removeEventListener("pointerdown", Eh, !0), window.removeEventListener("keydown", this.onSpaceDown), window.removeEventListener("keyup", this.onSpaceUp), window.removeEventListener("blur", this.releaseSpace), this.stopGesture?.();
	}
	cancelDrag() {
		this.cancelChange?.(), this.regionLayer?.cancelDrag();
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
		this.setViewport(sd);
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
		e && this.setViewport(fd(e, this.dashboard.display));
	}
	toggleFitView() {
		let e = this.stageSize;
		e && this.setViewport(md(this.viewport, e, this.dashboard.display));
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
		this.setViewport(Sd(this.viewport, e, t, this.panMode));
	}
	startsViewDrag(e, t = !1) {
		return e.button === yS ? !0 : e.button === 0 ? this.spaceHeld || t && (e.ctrlKey || e.metaKey) : !1;
	}
	onStagePointerDown(e) {
		if (!this.movesViewOnStage(e)) {
			this.releaseRegion(e);
			return;
		}
		e.preventDefault();
		let t = e;
		this.stopGesture?.(), this.stopGesture = dS({
			origin: e,
			onMove: (e) => {
				this.setViewport(dd(this.viewport, e.clientX - t.clientX, e.clientY - t.clientY)), t = e;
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
		let t = nd(e, this.primitives);
		return t.position.length > 0 || t.handles.length > 0;
	}
	remeasure(e, t, n) {
		return !n || e?.kind !== "primitive" || t.kind !== "primitive" ? n : xt(e.primitive, t.primitive, n);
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
		if (bh(e)) {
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
		let r = nd(t, this.primitives);
		t.locked || r.handles.includes(n) || this.beginResize(e, t, n);
	}
	beginMove(e, t, n) {
		let r = nd(t, this.primitives);
		if (!this.policy.allows("drag", n) || t.locked || r.position.length > 0) return;
		this.stopGesture?.();
		let i = structuredClone(this.dashboard), a = this.watchEscape(i, () => {
			this.dropContainerId = "", this.guides = [], this.spacing = [];
		}), o = {}, s = Qx(this.dashboard, n, this.measure), c = nS(this.dashboard, n, t.id, this.measure), l = {
			clientX: e.clientX,
			clientY: e.clientY
		}, u = dS({
			origin: e,
			threshold: vS,
			onMove: (r) => {
				l = {
					clientX: r.clientX,
					clientY: r.clientY
				};
				let { dx: i, dy: a } = this.displayDelta(e, r), u = this.snapEnabled && !r.ctrlKey && !r.metaKey, d = iS(s, t.id, i, a, this.dashboard, u, c, o);
				this.guides = u && c ? aS(s, d, c) : [], this.spacing = u && c ? oS(s, d, c) : [], U(this, "items-transform", { items: d }), this.updateDropContainer(l, n);
			},
			onEnd: (e, r) => {
				if (a(), this.dropContainerId = "", this.guides = [], this.spacing = [], !r) return;
				let o = this.clampedPointAt(l.clientX, l.clientY), s = n.length === 1 && o ? {
					itemId: t.id,
					x: o.x,
					y: o.y
				} : void 0;
				U(this, "item-transform-end", {
					before: i,
					drop: s
				});
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			u(), a();
		};
	}
	watchEscape(e, t) {
		let n = () => {
			this.stopGesture?.(), t(), U(this, "gesture-cancel", { before: e });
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
		let r = structuredClone(this.dashboard), i = this.watchEscape(r, () => {
			this.resizing = void 0, this.guides = [];
		}), a = structuredClone(t), o = s(this.dashboard.items, t.id), c = this.measure(t);
		this.resizing = {
			original: a,
			measured: c
		};
		let l = nS(this.dashboard, [t.id], t.id, this.measure), u = t.kind === "widget" ? this.widgets.find((e) => e.id === t.widget.type)?.layout.minSize : void 0, d = dS({
			origin: e,
			threshold: vS,
			onMove: (t) => {
				let r = this.snapEnabled && !t.altKey && !t.ctrlKey && !t.metaKey, i = tS(a, n, t.shiftKey, this.displayDelta(e, t), this.dashboard, {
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
		let r = structuredClone(this.dashboard), i = this.watchEscape(r, () => void 0), a = {
			x: e.clientX,
			y: e.clientY
		}, o = Bu(t), s = dS({
			origin: e,
			threshold: vS,
			onMove: (e) => {
				let r = {
					x: e.clientX,
					y: e.clientY
				}, i = Ku(o, n, a, r, e.shiftKey);
				U(this, "items-transform", { items: [Ju(t, i)] });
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
	updateDropContainer(e, t) {
		let n = this.clampedPointAt(e.clientX, e.clientY);
		if (!n || t.length !== 1) {
			this.dropContainerId = "";
			return;
		}
		let r = oe(this.dashboard.items, n.x, n.y, t, this.enteredGroupId || void 0, this.measure), i = s(this.dashboard.items, t[0] ?? "")?.parent;
		this.dropContainerId = r && r.id !== i?.id && this.policy.allows("drop", t, r.id) ? r.id : "";
	}
	onCanvasPointerDown(e) {
		if (this.startsViewDrag(e, !0) || this.isBasic) return;
		let t = this.clampedPointAt(e.clientX, e.clientY);
		if (!t) return;
		let n = e.shiftKey, r = n ? this.selectedItemIds : [];
		this.stopGesture?.(), this.stopGesture = dS({
			origin: e,
			threshold: vS,
			onMove: (e) => {
				let n = this.clampedPointAt(e.clientX, e.clientY);
				if (!n) return;
				let i = uS(t, n);
				this.marquee = i;
				let a = lS(this.dashboard, i, this.enteredGroupId || void 0, this.measure);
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
		e.stopPropagation(), this.setViewport(cd(this.viewport, e.detail.zoom));
	}
	onZoomReset(e) {
		e.stopPropagation(), this.resetView();
	}
	onZoomStep(e) {
		e.stopPropagation(), this.setViewport(ud(this.viewport, e.detail.direction));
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
		let { position: t, scalingBlockedBy: n } = nd(e, this.primitives), r = this.lockReason(t, n);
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
		if (Bu(e) !== 0 || e.kind === "primitive" && !jt(e.primitive) || e.kind === "primitive" && e.primitive.type === "line") return [];
		let t = nd(e, this.primitives).handles;
		return He.filter((e) => !t.includes(e)).map((t) => P`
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
		return e.kind === "primitive" && zu(e.primitive) && e.expressions?.rotation === void 0;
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
		return Hu(t, n && r ? {
			pivot: n,
			box: r
		} : void 0);
	}
	turnStyle(e, t) {
		let n = Bu(e);
		if (n === 0) return {};
		let r = Uu(t, this.pivotFor(e, t));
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
		if (e.arranged || n.kind !== "primitive" || Bu(n) !== 0) return [];
		let i = _l(n.primitive);
		return !i || nd(n, this.primitives).position.length > 0 ? [] : [...i.map((e, i) => P`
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
		return e.primitive.type !== "polygon" || !ll(t) ? [] : t.map((i, a) => P`
        <button
          data-edge-add=${a}
          class="edge-add"
          tabindex="-1"
          aria-label=${A.canvas.addPoint(e.name, a + 1)}
          style=${V(this.pointPosition(gl(i, t[(a + 1) % t.length]), n, r))}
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
		this.changePoints(e, hl(t, n, gl(t[n], r)));
	}
	onPointHandleDoubleClick(e, t, n) {
		if (e.stopPropagation(), t.kind !== "primitive" || t.locked) return;
		let r = _l(t.primitive);
		!r || t.primitive.type !== "polygon" || this.changePoints(t, fl(r, n));
	}
	onPointHandlePointerDown(e, t, n) {
		this.startsViewDrag(e) || (e.stopPropagation(), e.preventDefault(), U(this, "item-select", { itemId: t.id }), !(t.kind !== "primitive" || t.locked) && this.beginPointDrag(e, t, n));
	}
	beginPointDrag(e, t, n) {
		let r = _l(t.primitive);
		if (!r) return;
		this.stopGesture?.();
		let i = structuredClone(this.dashboard), a = this.watchEscape(i, () => void 0), o = s(this.dashboard.items, t.id)?.offset ?? {
			x: 0,
			y: 0
		}, { width: c, height: l } = this.dashboard.display, u = dS({
			origin: e,
			threshold: vS,
			onMove: (i) => {
				let { dx: a, dy: s } = this.displayDelta(e, i), u = this.snapEnabled && !i.ctrlKey && !i.metaKey, d = (e, t, n) => S(on(e + t, this.dashboard, u) - t, -n, 2 * n), f = [d(r[n][0] + a, o.x, c), d(r[n][1] + s, o.y, l)], p = {
					...t,
					primitive: vl(t.primitive, ml(r, n, f))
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
	showsHandles(e, t) {
		return !t || e.locked || this.selectedItemIds.length !== 1 ? !1 : this.policy.allows("drag", [e.id]);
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
			turned: Bu(n) !== 0
		};
	}
	renderPlaced(e) {
		let { item: t } = e, n = Xx(e, this.measure);
		if (!n) return F;
		let r = this.selectedItemIds.includes(t.id);
		if (Zx(e, n)) return r ? this.renderZeroSized(t, n) : F;
		let i = this.selectedItemIds.length === 1;
		return P`
      <div
        data-item-id=${t.id}
        class=${yx(this.itemClasses(e))}
        style=${V({
			...bS(n, this.dashboard.display),
			...this.turnStyle(t, n)
		})}
        @pointerdown=${(e) => this.onItemPointerDown(e, t)}
        @dblclick=${(e) => this.onItemDoubleClick(e, t)}
        @contextmenu=${(e) => this.onItemContextMenu(e, t)}
      >
        ${this.renderBadges(t)}
        ${r && i ? this.renderSelectionSize(n, Bu(t)) : F}
        ${this.showsGroupHint(t, r) ? this.renderGroupHint() : F}
        ${this.showsHandles(t, r) ? this.renderHandles(t) : F}
        ${this.showsHandles(t, r) ? this.renderRotateHandle(t) : F}
        ${this.showsHandles(t, r) ? this.renderPointHandles(e, n) : F}
      </div>
    `;
	}
	renderZeroSized(e, t) {
		let n = this.selectedItemIds.length === 1;
		return P`
      <div
        data-item-id=${e.id}
        class="selection selected zero-sized"
        style=${V(bS(t, this.dashboard.display))}
      >
        ${n ? this.renderSelectionSize(t) : F}
      </div>
    `;
	}
	renderSelectionBox() {
		if (this.selectedItemIds.length < 2) return F;
		let e = cS(this.dashboard, this.selectedItemIds, this.measure);
		return e ? P`
      <div
        class="multi-selection"
        style=${V(bS(e, this.dashboard.display))}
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
	renderMarquee() {
		return this.marquee ? P`
      <div
        class="marquee"
        style=${V(bS(this.marquee, this.dashboard.display))}
      ></div>
    ` : F;
	}
	renderCommandButton(e, t) {
		let n = Fp(kp(e), t, yh());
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
        ${this.renderArrangeGroup(xS)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(SS)}
        <span class="separator"></span>
        ${this.renderAlignTargetButton("selection", "mdi:selection", A.canvas.alignToSelection)}
        ${this.renderAlignTargetButton("parent", "mdi:crop-free", A.canvas.alignToParent)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(CS)}
      </div>
    `;
	}
	renderPanToggle() {
		return P`
      <button
        class=${yx({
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
        class=${yx({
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
        class=${yx({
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
      ${Ax(e.imageUrl, P`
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
		let e = this.dashboard, t = V({
			...bS(an(e), e.display),
			"--snap-size": `${e.display.snapSize * this.viewport.zoom}px`
		});
		return P`
      <div
        class="working-area ${this.gridVisible ? "" : "no-grid"}"
        aria-hidden="true"
        style=${t}
      ></div>
      ${ne(e.items).map((e) => this.renderPlaced(e))}
      ${this.renderSelectionBox()} ${this.renderMarquee()}
      ${this.guides.map((e) => this.renderGuide(e))}
      ${this.spacing.map((e) => this.renderSpacing(e))}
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
        class=${yx({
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
q([R({ attribute: !1 })], J.prototype, "policy", void 0), q([R({ attribute: !1 })], J.prototype, "dashboard", void 0), q([R({ attribute: !1 })], J.prototype, "preview", void 0), q([R({ attribute: !1 })], J.prototype, "widgets", void 0), q([R({ attribute: !1 })], J.prototype, "primitives", void 0), q([R()], J.prototype, "selectedItemId", void 0), q([R({ attribute: !1 })], J.prototype, "selectedItemIds", void 0), q([R()], J.prototype, "enteredGroupId", void 0), q([R({ type: Boolean })], J.prototype, "snapEnabled", void 0), q([R()], J.prototype, "alignTo", void 0), q([R({ type: Boolean })], J.prototype, "acceptingDrop", void 0), q([R({ type: Boolean })], J.prototype, "canUndo", void 0), q([R({ type: Boolean })], J.prototype, "canRedo", void 0), q([R({ attribute: !1 })], J.prototype, "layoutFrames", void 0), q([R()], J.prototype, "basicStep", void 0), q([R()], J.prototype, "selectedRegionId", void 0), q([R()], J.prototype, "moveMessage", void 0), q([R({ attribute: !1 })], J.prototype, "focusSource", void 0), q([R({ attribute: !1 })], J.prototype, "viewport", void 0), q([B(".canvas")], J.prototype, "canvas", void 0), q([B(".canvas-stage")], J.prototype, "stage", void 0), q([B("ods-region-layer")], J.prototype, "regionLayer", void 0), q([z()], J.prototype, "dropContainerId", void 0), q([z()], J.prototype, "marquee", void 0), q([z()], J.prototype, "guides", void 0), q([z()], J.prototype, "spacing", void 0), q([z()], J.prototype, "panMode", void 0), q([z()], J.prototype, "gridVisible", void 0), q([z()], J.prototype, "spaceHeld", void 0), J = q([L("ods-canvas")], J);
//#endregion
//#region src/ods-code-view.ts
var wS = {
	idle: "mdi:content-copy",
	copied: "mdi:check",
	failed: "mdi:alert-circle-outline"
}, TS = 2200, ES = class extends I {
	constructor(...e) {
		super(...e), this.automatic = !1, this.copyState = "idle";
	}
	static {
		this.styles = [
			W,
			G,
			ex,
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
			}, TS);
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
                .icon=${wS[this.copyState]}
              ></ha-icon>
              ${A.code.copy[this.copyState]}
            </ha-button>
          </header>
          ${this.renderAutomaticNotice()}
          ${this.preview?.warnings.map((e) => P`
                <ha-alert alert-type="warning">
                  ${yb(e)}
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
q([R({ type: Boolean })], ES.prototype, "automatic", void 0), q([R({ attribute: !1 })], ES.prototype, "preview", void 0), q([z()], ES.prototype, "copyState", void 0), ES = q([L("ods-code-view")], ES);
//#endregion
//#region node_modules/lit-html/directives/live.js
var DS = Gf(class extends Kf {
	constructor(e) {
		if (super(e), e.type !== Wf.PROPERTY && e.type !== Wf.ATTRIBUTE && e.type !== Wf.BOOLEAN_ATTRIBUTE) throw Error("The `live` directive is not allowed on child or event bindings");
		if (!Sx(e)) throw Error("`live` bindings can only contain a single expression");
	}
	render(e) {
		return e;
	}
	update(e, [t]) {
		if (t === bf || t === F) return t;
		let n = e.element, r = e.name;
		if (e.type === Wf.PROPERTY) {
			if (t === n[r]) return bf;
		} else if (e.type === Wf.BOOLEAN_ATTRIBUTE) {
			if (!!t === n.hasAttribute(r)) return bf;
		} else if (e.type === Wf.ATTRIBUTE && n.getAttribute(r) === t + "") return bf;
		return Dx(e), t;
	}
}), OS = class extends I {
	constructor(...e) {
		super(...e), this.text = "", this.pending = !1, this.busy = !1;
	}
	static {
		this.styles = [
			W,
			G,
			ex,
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
            .value=${DS(this.text)}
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
q([R()], OS.prototype, "text", void 0), q([R({ type: Boolean })], OS.prototype, "pending", void 0), q([R({ type: Boolean })], OS.prototype, "busy", void 0), q([R({ attribute: !1 })], OS.prototype, "problem", void 0), q([B("textarea")], OS.prototype, "editor", void 0), OS = q([L("ods-yaml-view")], OS);
//#endregion
//#region src/modal-dialog.ts
var kS = N`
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
`, AS = N`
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
`, jS = class {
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
		this.giveFocusBack = iy(), window.addEventListener("keydown", this.onWindowKeyDown, !0), this.dialog && this.host.requestUpdate();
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
}, MS = class extends I {
	constructor(...e) {
		super(...e), this.eyebrow = "", this.heading = "", this.body = "", this.confirmLabel = "", this.discardLabel = "", this.cancelLabel = "", this.names = [], this.modal = new jS(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			kS,
			AS,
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
q([R()], MS.prototype, "eyebrow", void 0), q([R()], MS.prototype, "heading", void 0), q([R()], MS.prototype, "body", void 0), q([R()], MS.prototype, "confirmLabel", void 0), q([R()], MS.prototype, "discardLabel", void 0), q([R()], MS.prototype, "cancelLabel", void 0), q([R({ attribute: !1 })], MS.prototype, "names", void 0), MS = q([L("ods-confirm-dialog")], MS);
//#endregion
//#region src/series.ts
var NS = "entity", PS = (e) => e.shape === "objects" && (e.nested ?? []).some((e) => e.shape === "entity"), FS = (e) => typeof e == "object" && !!e && !Array.isArray(e), IS = (e) => Array.isArray(e) ? e.filter(FS) : [], LS = (e, t = "") => {
	let n = (e.nested ?? []).flatMap((e) => e.default === void 0 ? [] : [[e.key, e.default]]);
	return {
		...Object.fromEntries(n),
		[NS]: t
	};
}, RS = (e, t) => t.length < (typeof e.max == "number" ? e.max : t.length + 1), zS = (e, t) => t.length > (typeof e.min == "number" ? e.min : 1), BS = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), VS = (e, t) => e.filter((e, n) => n !== t), HS = class extends I {
	constructor(...e) {
		super(...e), this.label = "", this.fieldKey = "", this.unit = "", this.placeholder = "", this.value = 0, this.min = 0, this.max = 4096, this.decimal = !1, this.disabled = !1, this.fixed = !1;
	}
	static {
		this.styles = [
			W,
			Qb,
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
		let t = uh(e);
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
q([R()], HS.prototype, "label", void 0), q([R()], HS.prototype, "fieldKey", void 0), q([R()], HS.prototype, "unit", void 0), q([R()], HS.prototype, "placeholder", void 0), q([R({ attribute: !1 })], HS.prototype, "value", void 0), q([R({ type: Number })], HS.prototype, "min", void 0), q([R({ type: Number })], HS.prototype, "max", void 0), q([R({ type: Boolean })], HS.prototype, "decimal", void 0), q([R({ type: Boolean })], HS.prototype, "disabled", void 0), q([R({ type: Boolean })], HS.prototype, "fixed", void 0), q([B("input")], HS.prototype, "input", void 0), HS = q([L("ods-property-field")], HS);
//#endregion
//#region src/ods-anchor-picker.ts
var US = [
	"lt",
	"mt",
	"rt",
	"lm",
	"mm",
	"rm",
	"lb",
	"mb",
	"rb"
], WS = (e) => US.some((t) => t === e), GS = class extends I {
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
        ${US.map((e) => this.renderPosition(e))}
      </div>
    `;
	}
};
q([R()], GS.prototype, "value", void 0), q([R({ type: Boolean })], GS.prototype, "disabled", void 0), GS = q([L("ods-anchor-picker")], GS);
//#endregion
//#region src/ods-color-picker.ts
var KS = class extends I {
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
        ${po[this.palette].map((e) => this.renderChoice(e.value, vo(e.id), P`
              <span class="swatch" style=${`background:${e.hex}`}></span>
            `))}
      </div>
    `;
	}
};
q([R()], KS.prototype, "palette", void 0), q([R()], KS.prototype, "value", void 0), q([R({ type: Boolean })], KS.prototype, "nullable", void 0), KS = q([L("ods-color-picker")], KS);
//#endregion
//#region src/font-faces.ts
var qS = "/api/opendisplay_studio/fonts", JS = "/api/opendisplay_studio/icon-font", YS = "ods-mdi", XS = /* @__PURE__ */ new Map(), ZS = (e) => `ods-font-${e.name.replace(/[^A-Za-z0-9_-]/g, "_")}-${e.version}`, QS = (e) => `${qS}/${encodeURIComponent(e.name)}?v=${e.version}`, $S = async (e, t, n) => {
	if (e.fetchWithAuth) try {
		let r = await e.fetchWithAuth(n);
		if (!r.ok) return;
		let i = new FontFace(t, await r.arrayBuffer());
		return await i.load(), document.fonts.add(i), t;
	} catch {
		return;
	}
}, eC = (e, t, n) => {
	let r = XS.get(t);
	return r || (r = $S(e, t, n), XS.set(t, r)), r;
}, tC = (e, t) => eC(e, ZS(t), QS(t)), nC = (e) => eC(e, YS, JS), rC = "mdi:", iC = 36, aC = 288, oC = 6, sC = (e) => e.startsWith(rC) ? e.slice(4) : e, cC = (e, t) => {
	let n = t.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (n.length === 0) return e;
	let r = e.filter((e) => n.every((t) => e.includes(t))), i = n[0], a = r.filter((e) => e.startsWith(i)), o = r.filter((e) => !e.startsWith(i));
	return [...a, ...o];
}, lC = (e, t) => ({
	first: Math.max(0, Math.floor(e / iC) - oC),
	last: Math.min(t, Math.ceil((e + aC) / iC) + oC)
}), uC = class extends I {
	constructor(...e) {
		super(...e), this.icons = [], this.glyphs = {}, this.value = "", this.iconFontReady = !1, this.search = "", this.listScroll = 0;
	}
	static {
		this.styles = [
			W,
			Qb,
			N`
      :host {
        display: block;
      }
      .list {
        position: relative;
        height: ${aC}px;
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
        height: ${iC}px;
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
        font-family: "${Md(YS)}";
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
		this.iconFontReady = await nC(e) !== void 0;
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
      <ha-icon icon=${`${rC}${e}`}></ha-icon>
    `;
	}
	renderIcon(e) {
		return P`
      <button
        type="button"
        title=${e}
        aria-label=${e}
        aria-pressed=${e === sC(this.value) ? "true" : "false"}
        @click=${() => this.choose(e)}
      >
        ${this.renderPicture(e)}
        <span>${e}</span>
      </button>
    `;
	}
	renderResults() {
		let e = cC(this.icons, this.search);
		if (e.length === 0) return P`
        <p class="empty">${A.iconPicker.noMatch}</p>
      `;
		let { first: t, last: n } = lC(this.listScroll, e.length);
		return P`
      <div class="list" @scroll=${this.onScroll}>
        <div style=${V({ height: `${e.length * iC}px` })}>
          <div
            class="rows"
            style=${V({ top: `${t * iC}px` })}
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
q([R({ attribute: !1 })], uC.prototype, "hass", void 0), q([R({ attribute: !1 })], uC.prototype, "icons", void 0), q([R({ attribute: !1 })], uC.prototype, "glyphs", void 0), q([R()], uC.prototype, "value", void 0), q([z()], uC.prototype, "iconFontReady", void 0), q([z()], uC.prototype, "search", void 0), q([z()], uC.prototype, "listScroll", void 0), q([B(".list")], uC.prototype, "list", void 0), uC = q([L("ods-icon-picker")], uC);
//#endregion
//#region src/floating-part.ts
var dC = [], fC = () => {
	let e = Th();
	return e === void 0 || e === document.body;
}, pC = class {
	constructor(e, t) {
		this.onWindowKeyDown = (e) => {
			e.key === "Escape" && dC.at(-1) === this && (e.stopPropagation(), e.preventDefault(), this.onEscape());
		}, this.onDocumentKeyDown = (e) => {
			e.stopPropagation(), (e.ctrlKey || e.metaKey) && !dh(e) && Mp(e) && e.preventDefault();
		}, this.onEscape = t, e.addController(this);
	}
	hostConnected() {
		this.giveFocusBack = iy(), dC.push(this), window.addEventListener("keydown", this.onWindowKeyDown, !0), document.addEventListener("keydown", this.onDocumentKeyDown);
	}
	hostDisconnected() {
		window.removeEventListener("keydown", this.onWindowKeyDown, !0), document.removeEventListener("keydown", this.onDocumentKeyDown), dC.splice(dC.indexOf(this), 1), fC() && this.returnFocus();
	}
	returnFocus() {
		this.giveFocusBack?.(), this.keepFocus();
	}
	keepFocus() {
		this.giveFocusBack = void 0;
	}
}, mC = 6, hC = 8, gC = class extends I {
	constructor(...e) {
		super(...e), this.heading = "", this.width = 220, this.floating = new pC(this, () => this.close()), this.resizeObserver = new ResizeObserver(() => this.place()), this.onOutsidePointer = (e) => {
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
		let t = e.offsetHeight, n = this.anchor.bottom + mC, r = n + t + hC <= window.innerHeight ? n : this.anchor.top - mC - t, i = Math.min(this.width, window.innerWidth - 16), a = Math.min(Math.max(hC, this.anchor.left), window.innerWidth - i - hC);
		e.style.top = `${Math.max(hC, r)}px`, e.style.left = `${a}px`, e.style.width = `${i}px`;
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
q([R()], gC.prototype, "heading", void 0), q([R({ attribute: !1 })], gC.prototype, "anchor", void 0), q([R({ type: Number })], gC.prototype, "width", void 0), q([B(".popover")], gC.prototype, "panel", void 0), gC = q([L("ods-popover")], gC);
//#endregion
//#region src/ods-icon-field.ts
var _C = "mdi:", vC = -1, yC = class extends I {
	constructor(...e) {
		super(...e), this.disabled = !1, this.names = [], this.glyphs = {}, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			Qb,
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
			let e = await Qg(this.hass);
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
		this.openAt(vC, e);
	}
	close() {
		this.closedAt = Date.now(), this.open = void 0;
	}
	onIconChange(e) {
		let t = sC(e.detail.icon), n = this.open?.index ?? 0;
		this.isList ? n === vC ? this.change([...this.icons, t]) : this.change(this.icons.map((e, r) => r === n ? t : e)) : this.change(t), this.close();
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
          <ha-icon icon=${`${_C}${sC(e)}`}></ha-icon>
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
		let e = sC(String(this.value ?? ""));
		return P`
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        @click=${this.openSingle}
      >
        ${e ? P`
                <ha-icon icon=${`${_C}${e}`}></ha-icon>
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
q([R({ attribute: !1 })], yC.prototype, "hass", void 0), q([R({ attribute: !1 })], yC.prototype, "field", void 0), q([R({ attribute: !1 })], yC.prototype, "value", void 0), q([R({ type: Boolean })], yC.prototype, "disabled", void 0), q([z()], yC.prototype, "open", void 0), q([z()], yC.prototype, "names", void 0), q([z()], yC.prototype, "glyphs", void 0), yC = q([L("ods-icon-field")], yC);
//#endregion
//#region src/ods-points-field.ts
var bC = class extends I {
	constructor(...e) {
		super(...e), this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			Qb,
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
		return cl(this.value);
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
		this.change(pl(this.points, e, t, r));
	}
	onXChange(e, t) {
		this.onCoordinateChange(e, 0, t);
	}
	onYChange(e, t) {
		this.onCoordinateChange(e, 1, t);
	}
	removeAt(e) {
		this.change(fl(this.points, e));
	}
	add() {
		this.change(dl(this.points));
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
          .disabled=${this.disabled || !ul(this.points)}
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
        .disabled=${this.disabled || !ll(e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.pointsField.add}
      </button>
    `;
	}
};
q([R({ attribute: !1 })], bC.prototype, "field", void 0), q([R({ attribute: !1 })], bC.prototype, "value", void 0), q([R({ type: Boolean })], bC.prototype, "disabled", void 0), bC = q([L("ods-points-field")], bC);
//#endregion
//#region src/ods-series-field.ts
var xC = class extends I {
	constructor(...e) {
		super(...e), this.palette = "bwr", this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			Qb,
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
		return IS(this.value);
	}
	change(e) {
		U(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onEntityChange(e, t) {
		t.stopPropagation(), this.change(BS(this.list, e, { [NS]: t.detail.value }));
	}
	onSettingsChange(e, t) {
		this.change(BS(this.list, e, t.detail.value));
	}
	removeAt(e) {
		this.change(VS(this.list, e));
	}
	add() {
		this.change([...this.list, LS(this.field)]);
	}
	get settingsSchema() {
		return (this.field.nested ?? []).filter((e) => e.key !== NS).map((e) => qo(e, this.palette));
	}
	get entityDomains() {
		return this.field.nested?.find(({ key: e }) => e === NS)?.domains;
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
            .disabled=${this.disabled || !zS(this.field, this.list)}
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
        .disabled=${this.disabled || !RS(this.field, e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.seriesField.add}
      </button>
    `;
	}
};
q([R({ attribute: !1 })], xC.prototype, "hass", void 0), q([R({ attribute: !1 })], xC.prototype, "field", void 0), q([R({ attribute: !1 })], xC.prototype, "value", void 0), q([R({ attribute: !1 })], xC.prototype, "palette", void 0), q([R({ type: Boolean })], xC.prototype, "disabled", void 0), xC = q([L("ods-series-field")], xC);
//#endregion
//#region src/ods-font-sample.ts
var SC = class extends I {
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
		let n = await tC(e, t);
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
q([R({ attribute: !1 })], SC.prototype, "hass", void 0), q([R({ attribute: !1 })], SC.prototype, "font", void 0), q([z()], SC.prototype, "family", void 0), q([z()], SC.prototype, "failed", void 0), SC = q([L("ods-font-sample")], SC);
//#endregion
//#region src/ods-font-field.ts
var CC = 400, wC = class extends I {
	constructor(...e) {
		super(...e), this.disabled = !1, this.fonts = [], this.loaded = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			Qb,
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
				this.fonts = await r_(this.hass);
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
		let e = o_(this.fonts, this.chosen);
		if (e) return P`
        <span class="name">${a_(e)}</span>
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
        .width=${CC}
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
q([R({ attribute: !1 })], wC.prototype, "hass", void 0), q([R({ attribute: !1 })], wC.prototype, "field", void 0), q([R({ attribute: !1 })], wC.prototype, "value", void 0), q([R({ type: Boolean })], wC.prototype, "disabled", void 0), q([z()], wC.prototype, "fonts", void 0), q([z()], wC.prototype, "loaded", void 0), q([z()], wC.prototype, "anchor", void 0), wC = q([L("ods-font-field")], wC);
//#endregion
//#region src/ranges.ts
var TC = 12, EC = [
	"green",
	"yellow",
	"orange",
	"red",
	"blue",
	"black"
], DC = (e) => typeof e == "object" && !!e && !Array.isArray(e), OC = (e) => Array.isArray(e) ? e.filter(DC).map((e) => ({
	from: typeof e.from == "number" ? e.from : null,
	color: typeof e.color == "string" ? e.color : "black"
})) : [], kC = (e, t) => {
	let n = fo[e], r = new Set(t.map((e) => e.color));
	return EC.find((e) => n.includes(e) && !r.has(e)) || (n.find((e) => !r.has(e)) ?? n[0] ?? "black");
}, AC = (e, t) => ({
	from: null,
	color: kC(e, t)
}), jC = (e, t) => t.length < (typeof e.max == "number" ? e.max : TC), MC = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), NC = (e, t) => e.filter((e, n) => n !== t), PC = (e, t) => e[t].from === null && e.findIndex((e) => e.from === null) !== t, FC = () => ({
	key: "from",
	label: A.rangesField.from,
	shape: "number",
	section: "appearance",
	decimal: !0,
	optional: !0
}), IC = () => ({
	key: "color",
	label: A.rangesField.color,
	shape: "color",
	section: "appearance"
}), LC = class extends I {
	constructor(...e) {
		super(...e), this.palette = "bwr", this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			Qb,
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
		return OC(this.value);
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
		this.change(MC(this.list, e, { [n]: r }));
	}
	removeAt(e) {
		this.change(NC(this.list, e));
	}
	add() {
		this.change([...this.list, AC(this.palette, this.list)]);
	}
	renderRange(e, t) {
		let n = A.rangesField.remove(t + 1);
		return P`
      <div
        class=${PC(this.list, t) ? "range idle" : "range"}
        data-range=${t}
      >
        <ods-value-field
          .field=${FC()}
          .value=${e.from}
          .palette=${this.palette}
          .disabled=${this.disabled}
          @primitive-field-change=${(e) => this.onRangeChange(t, e)}
        ></ods-value-field>
        <ods-value-field
          .field=${IC()}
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
        .disabled=${this.disabled || !jC(this.field, e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.rangesField.add}
      </button>
    `;
	}
};
q([R({ attribute: !1 })], LC.prototype, "hass", void 0), q([R({ attribute: !1 })], LC.prototype, "field", void 0), q([R({ attribute: !1 })], LC.prototype, "value", void 0), q([R({ attribute: !1 })], LC.prototype, "palette", void 0), q([R({ type: Boolean })], LC.prototype, "disabled", void 0), LC = q([L("ods-ranges-field")], LC);
//#endregion
//#region src/image-source.ts
var RC = /^(camera|image)\.[a-z0-9_]+$/, zC = /^media-source:\/\/media_source\/([^/]+)\/(.+)$/, BC = "media-source://", VC = (e) => RC.test(e) ? "entity" : /^https?:\/\//.test(e) || e.startsWith("data:") ? "web" : e.startsWith("/local/") || e.startsWith("/media/") || e.startsWith(BC) ? "file" : "other", HC = (e) => {
	let t = zC.exec(e);
	return t ? `/media/${t[1]}/${decodeURIComponent(t[2])}` : e.startsWith(BC) ? e : void 0;
}, UC = class extends I {
	constructor(...e) {
		super(...e), this.value = "";
	}
	static {
		this.styles = [
			W,
			Qb,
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
		let t = e.detail.value.media, n = HC(typeof t == "object" && t && "media_content_id" in t ? String(t.media_content_id) : String(t ?? ""));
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
		let e = VC(this.value);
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
q([R({ attribute: !1 })], UC.prototype, "hass", void 0), q([R()], UC.prototype, "value", void 0), UC = q([L("ods-image-picker")], UC);
//#endregion
//#region src/ods-image-field.ts
var WC = {
	entity: "mdi:cctv",
	web: "mdi:web",
	file: "mdi:file-image-outline",
	other: "mdi:image-off-outline"
}, GC = class extends I {
	constructor(...e) {
		super(...e), this.value = "", this.disabled = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			Qb,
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
		let e = VC(this.value);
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
        <ha-icon icon=${WC[e]}></ha-icon>
        <span class="name">${this.value || A.imagePicker.empty}</span>
      </button>
      ${this.renderPicker()}
    `;
	}
};
q([R({ attribute: !1 })], GC.prototype, "hass", void 0), q([R({ attribute: !1 })], GC.prototype, "field", void 0), q([R()], GC.prototype, "value", void 0), q([R({ type: Boolean })], GC.prototype, "disabled", void 0), q([z()], GC.prototype, "anchor", void 0), GC = q([L("ods-image-field")], GC);
//#endregion
//#region src/ods-value-field.ts
var KC = 4, qC = "lt", JC = class extends I {
	constructor(...e) {
		super(...e), this.palette = "bw", this.display = {
			width: 800,
			height: 480
		}, this.disabled = !1, this.compact = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			Qb,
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
		let n = Gt(this.field.min, this.display, -Infinity), r = Gt(this.field.max, this.display, Infinity), i = Number(t), a = this.field.decimal ? i : Math.round(i);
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
		let t = Ao(this.field, e.detail.value[this.field.key]);
		t !== Co && this.change(t);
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
        .min=${Gt(this.field.min, this.display, -Infinity)}
        .max=${Gt(this.field.max, this.display, Infinity)}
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
              <option value=${e} .selected=${DS(e === n)}>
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
        ${US.map((t) => P`
            <i class=${t === e ? "on" : ""}></i>
          `)}
      </span>
    `;
	}
	renderAnchor() {
		let e = String(this.value ?? "") || qC, t = WS(e) ? A.anchors[e] : e;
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
		return this.field.key === "anchor" ? this.renderAnchor() : e.length <= KC && e.every((e) => this.optionLabel(e).length <= 10) ? this.renderSegmented(e) : this.renderSelect(e);
	}
	colorName() {
		let e = String(this.value ?? "");
		return vo(po[this.palette].find((t) => t.value === e)?.id ?? e);
	}
	renderColor() {
		let e = this.value === null || this.value === void 0 ? "" : String(this.value), t = e ? _o(e, this.palette) : void 0, n = this.field.nullable && e !== "" && !this.disabled;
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
		return PS(this.field) ? this.renderSeries() : P`
      <ha-form
        .hass=${this.hass}
        .data=${{ [this.field.key]: ko(this.field, this.value) }}
        .schema=${[qo(this.field, this.palette)]}
        .computeLabel=${(e) => e.label}
        @value-changed=${this.onFormChange}
      ></ha-form>
    `;
	}
	isLabelledInside() {
		return this.compact || this.field.shape === "icon" || this.field.shape === "icons" || this.field.shape === "font" || this.field.shape === "image" || this.field.shape === "number" || this.field.shape === "coordinate" || this.field.shape === "boolean" || this.field.shape === "object" || this.field.shape === "objects" && !PS(this.field);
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
                  .value=${String(this.value ?? "") || qC}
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
q([R({ attribute: !1 })], JC.prototype, "hass", void 0), q([R({ attribute: !1 })], JC.prototype, "field", void 0), q([R({ attribute: !1 })], JC.prototype, "value", void 0), q([R()], JC.prototype, "palette", void 0), q([R({ attribute: !1 })], JC.prototype, "display", void 0), q([R({ type: Boolean })], JC.prototype, "disabled", void 0), q([R({ type: Boolean })], JC.prototype, "compact", void 0), q([z()], JC.prototype, "picker", void 0), JC = q([L("ods-value-field")], JC);
//#endregion
//#region src/ods-color-mapping.ts
var YC = class extends I {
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
		return yo(e, this.sourcePalette);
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
		let t = go(e.source) ?? "transparent";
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
q([R({ attribute: !1 })], YC.prototype, "hass", void 0), q([R({ attribute: !1 })], YC.prototype, "colors", void 0), q([R({ attribute: !1 })], YC.prototype, "mapping", void 0), q([R({ attribute: !1 })], YC.prototype, "sourcePalette", void 0), q([R({ attribute: !1 })], YC.prototype, "display", void 0), q([R()], YC.prototype, "heading", void 0), q([R()], YC.prototype, "help", void 0), YC = q([L("ods-color-mapping")], YC);
//#endregion
//#region node_modules/lit-html/directives/if-defined.js
var XC = (e) => e ?? F, ZC = (e, t) => {
	let n = getComputedStyle(t).direction === "rtl" ? -1 : 1;
	return {
		ArrowRight: n,
		ArrowLeft: -n,
		ArrowDown: 1,
		ArrowUp: -1
	}[e] ?? 0;
}, QC = (e, t) => {
	if (e.altKey || e.ctrlKey || e.metaKey) return;
	let n = [...t.querySelectorAll("button")], r = n.findIndex((e) => e.matches(":focus")), i = ZC(e.key, t), a;
	if (e.key === "Home" ? a = n[0] : e.key === "End" ? a = n.at(-1) : i !== 0 && (a = n[(r + i + n.length) % n.length]), a) return e.preventDefault(), a.focus(), a;
}, $C = class extends I {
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
		let n = QC(e, t)?.dataset.value;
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
        aria-labelledby=${XC(i("title"))}
        aria-describedby=${XC(i("about"))}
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
q([R({ attribute: !1 })], $C.prototype, "tiles", void 0), q([R()], $C.prototype, "value", void 0), q([R()], $C.prototype, "label", void 0), q([R({ type: Boolean })], $C.prototype, "pictures", void 0), $C = q([L("ods-choice-tiles")], $C);
//#endregion
//#region src/display-shape.ts
var ew = .03, tw = 2.5, nw = 5, rw = (e, t, n) => Math.min(n, Math.max(t, e)), iw = (e) => e === 90 || e === 270, aw = (e, t) => iw(t) ? {
	width: e.height,
	height: e.width
} : e, ow = (e, t) => {
	let n = aw(e, e.rotation), r = rw(Math.min(t.width, t.height) * ew, tw, nw), i = Math.min((t.width - 2 * r) / n.width, (t.height - 2 * r) / n.height), a = {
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
}, sw = (e) => e * Math.PI / 180, cw = (e, t) => {
	let n = Math.abs(Math.cos(sw(t))), r = Math.abs(Math.sin(sw(t)));
	return {
		width: e.width * n + e.height * r,
		height: e.width * r + e.height * n
	};
}, lw = (e, t, n) => {
	let r = cw(e, t);
	return Math.min(1, n.width / r.width, n.height / r.height);
}, uw = (e, t) => {
	let n = Math.abs(Math.cos(sw(t))), r = Math.abs(Math.sin(sw(t))), i = cw(e, t), a = i.width / i.height, o = Math.min(e.width / (n + r / a), e.height / (r + n / a));
	return {
		width: o,
		height: o / a
	};
}, dw = 6, fw = 9, pw = .13, mw = .76, hw = (e) => Math.sin(Math.PI / 2 * e), gw = (e) => 1 - (1 - e) ** 3, _w = (e) => Math.min(1, Math.max(0, e)), vw = (e, t, n) => {
	let r = Math.sign(t - e);
	if (r === 0) return t;
	let i = _w(n);
	if (i >= 1) return t;
	if (i < pw) {
		let t = hw(i / pw);
		return e - r * dw * t;
	}
	if (i < mw) {
		let n = gw((i - pw) / .63);
		return e - r * dw + (t - e + r * 15) * n;
	}
	let a = gw((i - mw) / .24);
	return t + r * fw * (1 - a);
}, yw = (e, t) => {
	let n = (t - (e % 360 + 360) % 360 + 540) % 360 - 180;
	return n === -180 ? 180 : n;
}, bw = {
	width: 240,
	height: 92
}, xw = class extends I {
	constructor(...e) {
		super(...e), this.width = 800, this.height = 480, this.rotation = 0, this.background = "white", this.accent = "#202124", this.box = bw, this.picture = "", this.turns = !1, this.angle = 0, this.target = 0, this.frame = 0;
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
		if (this.target += yw(this.target, e), !this.turns || Sw()) {
			this.angle = this.target;
			return;
		}
		let n = this.target, r = performance.now(), i = (e) => {
			let a = (e - r) / 860;
			this.angle = vw(t, n, a), a < 1 && (this.frame = requestAnimationFrame(i));
		};
		this.frame = requestAnimationFrame(i);
	}
	renderSkeleton(e) {
		let t = -e.width / 2, n = -e.height / 2, r = Math.max(3, e.height * .04), i = n + e.height * .25;
		return yf`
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
		return yf`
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
		return yf`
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
		let e = this.box, t = ow({
			width: this.width,
			height: this.height,
			rotation: this.rotation
		}, e), n = lw(t.housing, this.angle, e), r = uw(t.screen, this.angle), i = `${A.common.sizeInPixels(this.width, this.height)} · ${this.rotation}°`, a = `${e.width / 2} ${e.height / 2}`, o = this.picture ? this.renderPicture(r) : this.renderSkeleton(r), s = `translate(${a}) rotate(${this.angle}) scale(${n})`;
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
q([R({ type: Number })], xw.prototype, "width", void 0), q([R({ type: Number })], xw.prototype, "height", void 0), q([R({ type: Number })], xw.prototype, "rotation", void 0), q([R()], xw.prototype, "background", void 0), q([R()], xw.prototype, "accent", void 0), q([R({ attribute: !1 })], xw.prototype, "box", void 0), q([R()], xw.prototype, "picture", void 0), q([R({ type: Boolean })], xw.prototype, "turns", void 0), q([z()], xw.prototype, "angle", void 0), xw = q([L("ods-display-preview")], xw);
var Sw = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, Cw = 220, ww = 108, Tw = ({ width: e, height: t }) => {
	let n = Cw / Math.max(e, t);
	return {
		width: Math.max(ww, e * n),
		height: Math.max(ww, t * n)
	};
}, Ew = class extends I {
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
		this.go("answered"), this.focusNext = ".start ha-button", U(this, "rotation-found", { rotation: Qp(e) });
	}
	async send() {
		if (!this.hass || !this.device || this.sending) return;
		this.round += 1;
		let { round: e } = this;
		this.sending = !0, this.error = "", this.focusNext = ".panel";
		try {
			await Vg(this.hass, this.device.id), e === this.round && (this.step = "question");
		} catch (t) {
			e === this.round && (this.error = this.reasonFrom(t));
		} finally {
			e === this.round && (this.sending = !1);
		}
	}
	reasonFrom(e) {
		let t = A.orientation;
		return Wh(e) === "no_device" ? t.notAvailable : H(e, t.failed);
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
		let t = A.orientation, { width: n, height: r } = Tw(e);
		return P`
      <p id="question"><strong>${t.question}</strong></p>
      <p class="hint">${t.asleep}</p>
      <div
        class="card"
        role="group"
        aria-labelledby="question"
        style=${`width:${n}px;height:${r}px`}
      >
        ${Zp.map((e) => P`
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
q([R({ attribute: !1 })], Ew.prototype, "hass", void 0), q([R({ attribute: !1 })], Ew.prototype, "device", void 0), q([z()], Ew.prototype, "step", void 0), q([z()], Ew.prototype, "sending", void 0), q([z()], Ew.prototype, "error", void 0), Ew = q([L("ods-orientation")], Ew);
//#endregion
//#region src/ods-display-picker.ts
var Dw = {
	width: 420,
	height: 150
}, Ow = () => {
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
}, kw = (e) => e.map((e) => ({
	value: e.id,
	label: `${e.name} · ${A.common.size(e.width, e.height)}`
})), Aw = () => Am.map((e) => ({
	value: e.id,
	label: `${e.manufacturer} · ${e.name}`
})), jw = class extends I {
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
		}, this.reportedBackground = t), !this.hasUpdated && (this.source = oh(this.display), this.deviceId = this.display.deviceId ?? "");
	}
	change(e) {
		let { wanted: t } = this, n = e.palette === t.palette ? t.background : um(e.palette, t.background);
		this.reportedBackground = n, U(this, "display-change", { display: {
			...e,
			background: n
		} });
	}
	changeFields(e) {
		this.change(dm(this.display, e));
	}
	formChanged(e) {
		this.changeFields(e.detail.value);
	}
	sourceChosen(e) {
		let t = Ow().find(({ value: t }) => t === e.detail.value);
		!t || t.value === this.source || (this.source = t.value, this.source === "device" ? this.useDevice(this.deviceId || this.devices[0]?.id) : this.source === "preset" ? this.useProfile(this.display.profileId ?? "") : this.change(rh(this.display)));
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
			this.deviceId = e, this.change(ih(t, this.display));
			return;
		}
		let n = this.devices.find(({ id: t }) => t === e);
		n && (this.deviceId = n.id, this.change($m(this.display, n)));
	}
	useProfile(e) {
		let { now: t } = this, n = ah(e) ?? Am[0], r = t && oh(t) === "preset";
		this.change(r && t.profileId === n.id ? ih(t, this.display) : th(this.display, n, t?.palette));
	}
	renderForm(e) {
		return P`
      <ha-form
        .hass=${this.hass}
        .data=${cm(this.display)}
        .schema=${e}
        .computeLabel=${Wm}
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
        .computeLabel=${Wm}
        @value-changed=${i}
      ></ha-form>
    `;
	}
	get deviceOptions() {
		let e = kw(this.devices), t = this.now?.deviceId;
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
        ${this.renderList("profileId", A.newDashboard.display, Aw(), this.display.profileId ?? "", this.profileChanged)}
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
      ${this.renderForm(Nm())}
    `;
	}
	renderPalettes() {
		let e = sh(this.display, this.source, this.now);
		return e.length > 1 ? this.renderForm(Pm(e)) : F;
	}
	renderMisfit() {
		let e = ch(this.display, this.devices);
		if (!e) return F;
		let t = eh(this.display, e), n = A.displayPicker;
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
		let t = Xp(this.display.rotation, e);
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
      <span class="colors" title=${uo[e]}>
        <span class="swatches">
          ${fo[e].map((e) => P`
              <i class="swatch" style=${`background:${e}`}></i>
            `)}
        </span>
        ${uo[e]}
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
            .accent=${Km(e.palette)}
            .box=${Dw}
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
        .tiles=${Ow()}
        .value=${this.source}
        .label=${A.newDashboard.sources}
        @tile-choose=${this.sourceChosen}
      ></ods-choice-tiles>
      ${this.renderChoice()} ${this.renderPreview()} ${this.renderOrientation()}
    `;
	}
};
q([R({ attribute: !1 })], jw.prototype, "hass", void 0), q([R({ attribute: !1 })], jw.prototype, "display", void 0), q([R({ attribute: !1 })], jw.prototype, "devices", void 0), q([R({ attribute: !1 })], jw.prototype, "now", void 0), q([z()], jw.prototype, "source", void 0), jw = q([L("ods-display-picker")], jw);
//#endregion
//#region src/ods-note.ts
var Mw = class extends I {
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
q([R({ attribute: !1 })], Mw.prototype, "note", void 0), Mw = q([L("ods-note")], Mw);
//#endregion
//#region src/ods-dashboard-settings.ts
var Nw = class extends I {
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
		e.has("review") && (this.step = this.review ? "review" : "settings"), !(this.hasUpdated || !e.has("dashboard")) && (this.draft = pm(this.dashboard), this.now = this.draft.display);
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
		return Mb(e, this.pickedColors, this.draft.display.palette);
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
		this.draft = fm(this.draft, e.detail.value);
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
        .data=${lm(this.draft)}
        .schema=${e}
        .computeLabel=${Wm}
        .computeHelper=${Rm(n.rotation, r)}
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
          .disabled=${this.busy || !ym(this.draft)}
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
      ${Nb(e).map((e) => P`
          <ods-note .note=${e}></ods-note>
        `)}
    `;
	}
	renderSettings() {
		let { display: e, language: t } = this.draft;
		return P`
      ${this.renderForm(Hm(this.languages, t), !0)}
      <span class="form-label">${A.dashboardSettings.display}</span>
      <ods-display-picker
        .hass=${this.hass}
        .display=${e}
        .devices=${this.devices}
        .now=${this.now}
        @display-change=${this.displayChanged}
      ></ods-display-picker>
      ${this.renderForm(Um(e))}
      ${this.renderError(_m(e))}
      ${this.renderForm(qp(e, this.uploadSettings))}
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
q([R({ attribute: !1 })], Nw.prototype, "hass", void 0), q([R({ attribute: !1 })], Nw.prototype, "dashboard", void 0), q([R({ attribute: !1 })], Nw.prototype, "devices", void 0), q([R({ attribute: !1 })], Nw.prototype, "uploadSettings", void 0), q([R({ attribute: !1 })], Nw.prototype, "languages", void 0), q([R({ type: Boolean })], Nw.prototype, "busy", void 0), q([R()], Nw.prototype, "error", void 0), q([R({ attribute: !1 })], Nw.prototype, "review", void 0), q([z()], Nw.prototype, "draft", void 0), q([z()], Nw.prototype, "step", void 0), q([z()], Nw.prototype, "pickedColors", void 0), Nw = q([L("ods-dashboard-settings")], Nw);
//#endregion
//#region src/ods-delivery-status.ts
var Pw = class extends I {
	static {
		this.styles = [
			W,
			Yb,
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
q([R({ attribute: !1 })], Pw.prototype, "message", void 0), Pw = q([L("ods-delivery-status")], Pw);
//#endregion
//#region src/ods-conflict-dialog.ts
var Fw = () => ({
	id: "open",
	icon: "mdi:folder-open-outline",
	label: A.conflict.open,
	help: A.conflict.openHelp
}), Iw = (e) => ({
	id: "copy",
	icon: "mdi:content-copy",
	label: A.conflict.copy,
	help: e
}), Lw = () => ({
	id: "overwrite",
	icon: "mdi:content-save-alert-outline",
	label: A.conflict.overwrite,
	help: A.conflict.overwriteHelp
}), Rw = class extends I {
	constructor(...e) {
		super(...e), this.language = "en", this.error = "", this.busy = !1, this.modal = new jS(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			kS,
			AS,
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
		if (this.conflict?.kind === "deleted") return [Iw(A.conflict.copyDeletedHelp)];
		let e = [Iw(A.conflict.copyHelp), Lw()];
		return this.conflict?.kind === "newer" ? [Fw(), ...e] : e;
	}
	get explanation() {
		let { conflict: e } = this;
		if (!e || e.kind === "deleted") return A.conflict.deletedBody;
		let t = Ym(e.dashboard, this.language);
		return e.kind === "newer" ? A.conflict.newerBody(t) : A.conflict.brokenBody(t, e.dashboard.error);
	}
	renderChoice(e) {
		return P`
      <button
        type="button"
        class=${yx({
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
q([R({ attribute: !1 })], Rw.prototype, "conflict", void 0), q([R()], Rw.prototype, "language", void 0), q([R()], Rw.prototype, "error", void 0), q([R({ type: Boolean })], Rw.prototype, "busy", void 0), Rw = q([L("ods-conflict-dialog")], Rw);
//#endregion
//#region node_modules/lit-html/directives/repeat.js
var zw = (e, t, n) => {
	let r = /* @__PURE__ */ new Map();
	for (let i = t; i <= n; i++) r.set(e[i], i);
	return r;
}, Bw = Gf(class extends Kf {
	constructor(e) {
		if (super(e), e.type !== Wf.CHILD) throw Error("repeat() can only be used in text expressions");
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
		let i = Ox(e), { values: a, keys: o } = this.dt(t, n, r);
		if (!Array.isArray(i)) return this.ut = o, a;
		let s = this.ut ??= [], c = [], l, u, d = 0, f = i.length - 1, p = 0, m = a.length - 1;
		for (; d <= f && p <= m;) if (i[d] === null) d++;
		else if (i[f] === null) f--;
		else if (s[d] === o[p]) c[p] = Tx(i[d], a[p]), d++, p++;
		else if (s[f] === o[m]) c[m] = Tx(i[f], a[m]), f--, m--;
		else if (s[d] === o[m]) c[m] = Tx(i[d], a[m]), wx(e, c[m + 1], i[d]), d++, m--;
		else if (s[f] === o[p]) c[p] = Tx(i[f], a[p]), wx(e, i[d], i[f]), f--, p++;
		else if (l === void 0 && (l = zw(o, p, m), u = zw(s, d, f)), l.has(s[d])) {
			if (l.has(s[f])) {
				let t = u.get(o[p]), n = t === void 0 ? null : i[t];
				if (n === null) {
					let t = wx(e, i[d]);
					Tx(t, a[p]), c[p] = t;
				} else c[p] = Tx(n, a[p]), wx(e, i[d], n), i[t] = null;
				p++;
			} else kx(i[f]), f--;
		} else kx(i[d]), d++;
		for (; p <= m;) {
			let t = wx(e, c[m + 1]);
			Tx(t, a[p]), c[p++] = t;
		}
		for (; d <= f;) {
			let e = i[d++];
			e !== null && kx(e);
		}
		return this.ut = o, Dx(e, c), bf;
	}
}), Vw = () => A.dashboardStatus, Hw = class extends I {
	constructor(...e) {
		super(...e), this.language = "en", this.notice = "", this.error = "", this.busy = !1, this.loadError = "", this.pictures = /* @__PURE__ */ new Map(), this.reading = 0, this.modal = new jS(this, () => this.close());
	}
	static {
		this.styles = [
			W,
			G,
			kS,
			AS,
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
			let r = await Ng(e, t.id);
			if (n !== this.reading) return;
			this.versions = r, this.loadError = "";
		} catch (e) {
			n === this.reading && (this.loadError = this.reasonFor(e));
			return;
		}
		await this.draw(e, t.id, n);
	}
	reasonFor(e) {
		let t = Wh(e);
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
			return { url: await Pg(e, t, n) };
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
		let n = Xm(e, this.language);
		return P`
      <img src=${t.url} alt=${A.versions.picture(n)} />
    `;
	}
	renderChoice(e) {
		if (e.error) return P`
        <span>${A.versions.broken} ${e.error}</span>
      `;
		let t = Xm(e, this.language);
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
		let t = Vw()[e.status], n = e.name || A.gallery.broken.unnamed;
		return P`
      <li class="version">
        <div class="picture">${this.renderPicture(e)}</div>
        <div class="copy">
          <strong>${Xm(e, this.language)}</strong>
          <span>${t ? `${n} · ${t}` : n}</span>
          ${this.renderChoice(e)}
        </div>
      </li>
    `;
	}
	renderList() {
		return this.versions?.length ? P`
      <ul class="versions" aria-label=${A.versions.list}>
        ${Bw(this.versions, ({ updatedAt: e }) => e, (e) => this.renderVersion(e))}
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
		let e = Xm(this.dashboard, this.language);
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
q([R({ attribute: !1 })], Hw.prototype, "hass", void 0), q([R({ attribute: !1 })], Hw.prototype, "dashboard", void 0), q([R()], Hw.prototype, "language", void 0), q([R()], Hw.prototype, "notice", void 0), q([R()], Hw.prototype, "error", void 0), q([R({ type: Boolean })], Hw.prototype, "busy", void 0), q([z()], Hw.prototype, "versions", void 0), q([z()], Hw.prototype, "loadError", void 0), q([z()], Hw.prototype, "pictures", void 0), Hw = q([L("ods-versions-dialog")], Hw);
//#endregion
//#region src/visible-text.ts
var Uw = /[\p{C}\p{Z}\p{White_Space}\p{Default_Ignorable_Code_Point}\u2800]+/gu, Ww = /(.)\1*/gsu, Gw = 2048, Kw = (e) => e === " " ? e : e.replace(Ww, (e, t) => {
	let n = (t.codePointAt(0) ?? 0).toString(16), r = e.length / t.length, i = r > 1 ? `×${r}` : "";
	return `\\u{${n.padStart(4, "0")}}${i}`;
}), qw = (e) => {
	let t = [...e.replace(Uw, Kw)];
	return {
		text: t.slice(0, Gw).join(""),
		hidden: Math.max(0, t.length - Gw)
	};
}, Jw = (e) => e.map((e) => qw(e).text).join(", "), Yw = class extends I {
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
		return [...t.length > 0 ? [r.imagesLeftOut(Jw(t))] : [], ...n.length > 0 ? [r.optionsLeftOut(Jw(n))] : []];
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
		let n = A.importDialog.webAddresses, r = qw(e.address), i = `address-${t}`;
		return P`
      <li>
        ${this.renderChoice(e, i)}
        <code id=${i} tabindex="0">${r.text}</code>
        ${r.hidden > 0 ? P`
                <p>${n.shortened(r.hidden)}</p>
              ` : F}
        <p>${n.usedBy(Jw([...e.images, ...e.widgets]))}</p>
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
q([R({ attribute: !1 })], Yw.prototype, "addresses", void 0), q([R({ attribute: !1 })], Yw.prototype, "leftOut", void 0), Yw = q([L("ods-import-addresses")], Yw);
//#endregion
//#region src/ods-import-entities.ts
var Xw = "entity", Zw = class extends I {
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
		let a = cy(e, t), o = {
			...a && { include_entities: a },
			...n.length > 0 && { exclude_entities: n }
		}, s = [{
			name: Xw,
			label: A.importDialog.entities.yours,
			selector: { entity: o }
		}];
		return this.schemas.set(r, s), s;
	}
	renderPicker(e, t, n) {
		return P`
      <ha-form
        .hass=${this.hass}
        .data=${t === void 0 ? {} : { [Xw]: t }}
        .schema=${e}
        .computeLabel=${(e) => e.label}
        .disabled=${this.busy}
        @value-changed=${(e) => {
			e.stopPropagation();
			let t = e.detail.value[Xw];
			n(typeof t == "string" && t ? t : void 0);
		}}
      ></ha-form>
    `;
	}
	renderChoice({ fits: e, unknownFilter: t }, n) {
		let { questions: r } = this, i = A.importDialog.entities;
		return !r || t ? P`
        <p class="important">${i.unknownFilter}</p>
      ` : cy(r, e)?.length === 0 ? P`
      <p class="important">${i.nothingFits}</p>
    ` : n(r);
	}
	renderUsers(e) {
		return P`
      <p>${A.importDialog.entities.usedBy(Jw(e))}</p>
    `;
	}
	renderEntity(e, t) {
		let n = A.importDialog.entities, r = this.hass?.states?.[e.id]?.attributes?.friendly_name, i = typeof r == "string" ? r : e.id;
		return P`
      <li>
        <div role="group" aria-labelledby=${`entity-${t}`}>
          <code id=${`entity-${t}`}>${qw(e.id).text}</code>
          <p class=${e.exists ? "" : "important"}>
            ${e.exists ? n.exists(qw(i).text) : n.missing}
          </p>
          ${this.renderUsers(ly(e.usedBy))}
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
            ${qw(e.label).text}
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
          <code tabindex="0">${qw(e.template).text}</code>
          ${e.unclear ? P`
                  <p class="important">${t.unclear}</p>
                ` : F}
          ${e.entities.length > 0 ? P`
                  <p>${t.inTemplate(Jw(e.entities))}</p>
                ` : F}
          ${this.renderUsers(ly(e.usedBy))}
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
      <ha-alert alert-type="info">${t(Jw(e))}</ha-alert>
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
q([R({ attribute: !1 })], Zw.prototype, "hass", void 0), q([R({ attribute: !1 })], Zw.prototype, "questions", void 0), q([R({ attribute: !1 })], Zw.prototype, "missingWidgets", void 0), q([R({ attribute: !1 })], Zw.prototype, "entities", void 0), q([R({ attribute: !1 })], Zw.prototype, "slots", void 0), q([R({ type: Boolean })], Zw.prototype, "busy", void 0), Zw = q([L("ods-import-entities")], Zw);
//#endregion
//#region src/ods-import-dialog.ts
var Y = class extends I {
	constructor(...e) {
		super(...e), this.colors = [], this.busy = !1, this.reviewsYaml = !1, this.forStarter = !1, this.adjusted = !1, this.mapping = {}, this.leftOut = /* @__PURE__ */ new Set(), this.chosen = {
			entities: {},
			slots: {}
		}, this.step = "report", this.modal = new jS(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			kS,
			AS,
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
		e.has("report") && (this.leftOut = /* @__PURE__ */ new Set()), e.has("colors") && (this.mapping = dg(this.colors)), e.has("entities") && (this.chosen = {
			entities: {},
			slots: {}
		}, this.step = this.hasReport ? "report" : "entities"), (e.has("entities") || e.has("leftOut")) && (this.questions = this.remainingQuestions());
	}
	updated(e) {
		e.get("step") !== void 0 && this.renderRoot.querySelector("h2")?.focus();
	}
	get hasReport() {
		return this.display !== void 0 || this.report !== void 0 && Rb(this.report);
	}
	remainingQuestions() {
		return this.entities && uy(this.entities, this.leftOut);
	}
	get asksForEntities() {
		return this.questions !== void 0 && sy(this.questions);
	}
	get offersEntities() {
		return this.questions !== void 0 && oy(this.questions);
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
		e.stopPropagation(), this.chosen = dy(this.chosen, e.detail);
	}
	onChooseForSlot(e) {
		e.stopPropagation(), this.chosen = fy(this.chosen, e.detail);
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
		return this.report ? Lb(this.report).map((e) => P`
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
var Qw = ({ key: e, shiftKey: t }, n, r) => {
	if (r !== 0) {
		if (e === "Home") return 0;
		if (e === "End") return r - 1;
		if (e === "ArrowDown" || e === "Tab" && !t) return (n + 1) % r;
		if (e === "ArrowUp" || e === "Tab" && t) return n <= 0 ? r - 1 : n - 1;
	}
}, $w = class extends I {
	constructor(...e) {
		super(...e), this.entries = [], this.label = "", this.floating = new pC(this, () => {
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
		let t = [...this.menu.querySelectorAll("button:enabled")], n = Qw(e, t.findIndex((e) => e.matches(":focus")), t.length);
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
q([R({ attribute: !1 })], $w.prototype, "entries", void 0), q([R()], $w.prototype, "label", void 0), q([B(".menu")], $w.prototype, "menu", void 0), $w = q([L("ods-context-menu")], $w);
//#endregion
//#region src/ods-shortcuts-dialog.ts
var eT = [
	"edit",
	"arrange",
	"group",
	"view",
	"history"
], tT = class extends I {
	constructor(...e) {
		super(...e), this.basic = !1, this.modal = new jS(this, () => this.close());
	}
	static {
		this.styles = [
			W,
			G,
			kS,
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
		let t = yh(), n = {
			canUndo: !0,
			canRedo: !0,
			basic: this.basic
		}, r = Dp.filter((t) => t.group === e && t.shortcuts.length > 0).map((e) => {
			let r = Fp(e, n, t), i = e.shortcuts.map((r) => Fp({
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
          ${eT.map((e) => this.renderGroup(e))}
        </div>
      </dialog>
    `;
	}
};
q([R({ type: Boolean })], tT.prototype, "basic", void 0), tT = q([L("ods-shortcuts-dialog")], tT);
//#endregion
//#region src/ods-basic-steps.ts
var nT = class extends I {
	constructor(...e) {
		super(...e), this.step = "layout";
	}
	static {
		this.styles = [
			W,
			G,
			Qb,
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
q([R()], nT.prototype, "step", void 0), nT = q([L("ods-basic-steps")], nT);
//#endregion
//#region src/ods-broken-card.ts
var rT = class extends I {
	constructor(...e) {
		super(...e), this.language = "en";
	}
	static {
		this.styles = [
			W,
			G,
			Xb,
			Zb,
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
		let { id: e, name: t, error: n } = this.dashboard, r = Jm(this.dashboard, this.language);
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
q([R({ attribute: !1 })], rT.prototype, "dashboard", void 0), q([R()], rT.prototype, "language", void 0), q([B(".dashboard-card-open")], rT.prototype, "openButton", void 0), rT = q([L("ods-broken-card")], rT);
//#endregion
//#region src/ods-broken-dialog.ts
var iT = class extends I {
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
q([R({ attribute: !1 })], iT.prototype, "dashboard", void 0), q([R({ type: Boolean })], iT.prototype, "saving", void 0), q([R()], iT.prototype, "error", void 0), iT = q([L("ods-broken-dialog")], iT);
//#endregion
//#region src/ods-dashboard-card.ts
var aT = {
	width: 240,
	height: 92
}, oT = () => ({
	id: "copy-as-advanced",
	label: A.gallery.menu.copyAsAdvanced,
	icon: "mdi:arrow-all"
}), sT = ({ mode: e }) => [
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
	...e === "basic" ? [oT()] : [],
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
], cT = class extends I {
	constructor(...e) {
		super(...e), this.language = "en", this.menuOpen = !1, this.renaming = !1, this.picture = "", this.draftName = "";
	}
	static {
		this.styles = [
			W,
			G,
			Xb,
			Zb,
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
		let t = sT(this.dashboard).find((t) => t.id === e.detail.id);
		t && (e.stopPropagation(), U(this, "dashboard-menu-action", {
			dashboard: this.dashboard,
			action: t.id
		}));
	}
	onRenameInput(e) {
		U(this, "dashboard-rename-input", { name: uh(e) });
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
          .accent=${Km(e.palette)}
          .box=${aT}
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
        aria-label=${uo[e]}
        title=${uo[e]}
      >
        ${fo[e].map((e) => P`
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
        .entries=${sT(this.dashboard)}
        @menu-select=${this.onMenuSelect}
        @menu-close=${this.toggleMenu}
      ></ods-context-menu>
    ` : F;
	}
	render() {
		let e = this.dashboard;
		return P`
      <article class=${yx({
			"dashboard-card": !0,
			"menu-open": this.menuOpen
		})} data-dashboard-id=${e.id}>
        ${this.renderMiniature()}
        <div class="dashboard-card-copy">
          ${this.renderTitle()}
          <small>
            ${A.gallery.updated(Jm(e, this.language))}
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
q([R({ attribute: !1 })], cT.prototype, "dashboard", void 0), q([R()], cT.prototype, "language", void 0), q([R({ type: Boolean })], cT.prototype, "menuOpen", void 0), q([R({ type: Boolean })], cT.prototype, "renaming", void 0), q([R()], cT.prototype, "picture", void 0), q([R()], cT.prototype, "draftName", void 0), q([B(".dashboard-card")], cT.prototype, "box", void 0), q([B(".dashboard-rename-input")], cT.prototype, "renameInput", void 0), q([B(".dashboard-menu-trigger")], cT.prototype, "menuTrigger", void 0), cT = q([L("ods-dashboard-card")], cT);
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
			Xb,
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
		this.page && Ch(this.page);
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
		this.searchText = uh(e);
	}
	onSortChange(e) {
		this.sort = uh(e) === "name" ? "name" : "updated";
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
		let e = bm(this.dashboards, this.searchText, this.sort, this.language), t = bm(this.namedBroken, this.searchText, this.sort, this.language);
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
q([R({ attribute: !1 })], X.prototype, "dashboards", void 0), q([R({ attribute: !1 })], X.prototype, "brokenDashboards", void 0), q([R({ attribute: !1 })], X.prototype, "pictures", void 0), q([R({ attribute: !1 })], X.prototype, "hass", void 0), q([R()], X.prototype, "error", void 0), q([R({ attribute: !1 })], X.prototype, "failure", void 0), q([R({ type: Boolean })], X.prototype, "saving", void 0), q([R()], X.prototype, "dialog", void 0), q([R({ attribute: !1 })], X.prototype, "draft", void 0), q([R({ attribute: !1 })], X.prototype, "deleting", void 0), q([z()], X.prototype, "searchText", void 0), q([z()], X.prototype, "sort", void 0), q([z()], X.prototype, "menuDashboardId", void 0), q([z()], X.prototype, "brokenDashboardId", void 0), q([B(".dashboard-library")], X.prototype, "page", void 0), q([Uf("ods-dashboard-card")], X.prototype, "cards", void 0), X = q([L("ods-gallery")], X);
//#endregion
//#region src/integrations-page.ts
var lT = "/config/integrations/dashboard", uT = 1e4, dT = class {
	constructor(e) {
		this.isRefused = !1, this.subscription = new ey({
			ask: Wg,
			tell: (e) => {
				this.isRefused = !1, this.news = e, this.host.requestUpdate();
			},
			ended: (e) => {
				clearTimeout(this.retryTimer), e && (this.isRefused = !0, this.retryTimer = setTimeout(() => this.subscription.askAgain(), uT), this.host.requestUpdate());
			}
		}), this.host = e, e.addController(this);
	}
	find(e) {
		return this.news?.displays.find((t) => t.deviceId === e);
	}
	hostConnected() {
		this.host.requestUpdate();
	}
	hostUpdated() {
		this.host.hass && this.subscription.start(this.host.hass.connection);
	}
	hostDisconnected() {
		this.subscription.stop();
	}
}, fT = class extends I {
	constructor(...e) {
		super(...e), this.deviceId = "", this.deviceName = "", this.dashboardId = "", this.isKept = !1, this.failure = "", this.watch = new dT(this);
	}
	static {
		this.styles = [W, N`
      :host {
        display: grid;
        gap: 8px;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      p.replaces {
        color: var(--studio-text);
      }
    `];
	}
	renderAlert(e) {
		return P`
      <ha-alert alert-type="warning">${e}</ha-alert>
    `;
	}
	get replacesText() {
		let { replaces: e, mayReplace: t } = A.displays.guide, n = this.watch.find(this.deviceId);
		if (!n) return t(this.deviceName);
		let { dashboardId: r } = yy(n);
		if (r === this.dashboardId) return "";
		let i = Oy(this.stored, r);
		return i ? e(this.deviceName, i) : "";
	}
	renderPlan() {
		let { replacesText: e } = this;
		return P`
      <p>${A.displays.guide.willKeep(this.deviceName)}</p>
      ${e ? P`
              <p class="replaces">${e}</p>
            ` : F}
    `;
	}
	render() {
		let e = A.displays;
		return this.watch.news?.error ? this.renderAlert(e.unreadable) : this.failure ? this.renderAlert(e.guide.notKept(this.deviceName, this.failure)) : this.isKept ? P`
      <p>${e.guide.kept(this.deviceName)}</p>
    ` : this.renderPlan();
	}
};
q([R({ attribute: !1 })], fT.prototype, "hass", void 0), q([R()], fT.prototype, "deviceId", void 0), q([R()], fT.prototype, "deviceName", void 0), q([R({ attribute: !1 })], fT.prototype, "stored", void 0), q([R()], fT.prototype, "dashboardId", void 0), q([R({ type: Boolean })], fT.prototype, "isKept", void 0), q([R()], fT.prototype, "failure", void 0), fT = q([L("ods-guide-updates")], fT);
//#endregion
//#region src/ods-starter-picker.ts
var pT = "", mT = (e) => {
	let t = A.basic;
	return {
		value: e.id,
		icon: e.icon,
		title: e.name,
		hint: e.description,
		tag: e.mode === "basic" ? t.basic : t.advanced,
		picture: e.picture ?? void 0
	};
}, hT = () => ({
	value: pT,
	icon: "mdi:selection",
	title: A.starters.empty,
	hint: A.starters.emptyHint
}), gT = class extends I {
	constructor(...e) {
		super(...e), this.language = "en", this.withoutEmpty = !1, this.gone = "", this.offers = new Ev((e) => this.ask(e), () => this.takeOffers());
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
		!(e.has("display") || e.has("language")) || !this.hass || (vm(this.display) ? this.offers.clear() : this.offers.update(wv(this)));
	}
	ask(e) {
		return this.hass ? Xg(this.hass, e) : Promise.resolve([]);
	}
	takeOffers() {
		let { starters: e = [] } = this.offers, t = this.wanted ?? this.starter, n = Dv(e, t, this.withoutEmpty);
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
        .tiles=${[...this.withoutEmpty ? [] : [hT()], ...e.map(mT)]}
        .value=${this.starter?.id ?? pT}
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
q([R({ attribute: !1 })], gT.prototype, "hass", void 0), q([R({ attribute: !1 })], gT.prototype, "display", void 0), q([R()], gT.prototype, "language", void 0), q([R({ attribute: !1 })], gT.prototype, "starter", void 0), q([R({
	type: Boolean,
	attribute: "without-empty"
})], gT.prototype, "withoutEmpty", void 0), q([z()], gT.prototype, "gone", void 0), gT = q([L("ods-starter-picker")], gT);
//#endregion
//#region src/ods-guide-dialog.ts
var _T = {
	width: 380,
	height: 260
}, vT = class extends I {
	constructor(...e) {
		super(...e), this.devices = [], this.unavailable = [], this.dashboards = [], this.broken = [], this.modal = new jS(this, () => this.close(), { staysOnClickBeside: !0 }), this.shownPart = "";
	}
	static {
		this.styles = [
			W,
			G,
			kS,
			AS,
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
			Hy(this.guide),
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
		return t === "display" ? e.pickDisplay : t === "starter" ? e.pickContent : t === "sources" ? A.starters.chooseSources : a ? e.maybeSent : i ? e.saved : r && !Hy(this.guide) ? e.notSent : n.display.deviceId ? e.send : e.keep;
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
          <a href=${lT}>${n.openIntegrations}</a>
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
      ${this.renderMissingDisplays()} ${Ax(t, n)}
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
          .box=${_T}
          .picture=${t?.imageUrl ?? ""}
        ></ods-display-preview>
        ${Qy(this.guide) ? this.renderAction({ action: "redraw" }) : F}
      </div>
    `;
	}
	renderPrompts() {
		let { picture: e, result: t, isSendUnsure: n } = this.guide, r = e?.sourcePrompts ?? [], i = t !== void 0 && !n;
		return r.length === 0 || i ? F : P`
      <p>${A.guide.withoutSource(r.join(", "))}</p>
      ${$y(this.guide) ? this.renderAction({ action: "choose-sources" }) : F}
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
		let { draft: e, stored: t, isKept: n, keepError: r } = this.guide;
		return e.display.deviceId ? P`
      <ods-guide-updates
        .hass=${this.hass}
        .deviceId=${e.display.deviceId}
        .deviceName=${this.deviceName}
        .stored=${{
			dashboards: this.dashboards,
			broken: this.broken
		}}
        .dashboardId=${t?.id ?? ""}
        .isKept=${!!n}
        .failure=${r ?? ""}
      ></ods-guide-updates>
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
                ${A.guide.step(Vy(e), 3)}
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
            ${rb(e).map((e) => this.renderAction(e))}
          </footer>
        </section>
      </dialog>
    `;
	}
};
q([R({ attribute: !1 })], vT.prototype, "hass", void 0), q([R({ attribute: !1 })], vT.prototype, "guide", void 0), q([R({ attribute: !1 })], vT.prototype, "devices", void 0), q([R({ attribute: !1 })], vT.prototype, "unavailable", void 0), q([R({ attribute: !1 })], vT.prototype, "dashboards", void 0), q([R({ attribute: !1 })], vT.prototype, "broken", void 0), vT = q([L("ods-guide-dialog")], vT);
//#endregion
//#region src/ods-update-offer.ts
var yT = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.canKeep = !1, this.isSaving = !1, this.isAccepted = !1, this.failure = "", this.watch = new dT(this);
	}
	static {
		this.styles = [
			W,
			Yb,
			N`
      :host {
        display: flex;
        justify-content: center;
      }
      .hint-text {
        max-height: 6em;
      }
      p {
        margin: 0;
      }
      .actions {
        display: flex;
        margin-top: 8px;
      }
      .label {
        display: block;
        white-space: normal;
      }
    `
		];
	}
	willUpdate(e) {
		e.has("sent") && (this.isSaving = !1, this.isAccepted = !1, this.failure = "");
	}
	close() {
		U(this, "update-offer-close");
	}
	async keep() {
		let { hass: e, sent: t } = this, { deviceId: n } = t.display;
		if (!e || !n || this.isSaving) return;
		this.isSaving = !0, this.isAccepted = !0, this.failure = "";
		let r = "";
		try {
			await Gg(e, n, {
				dashboardId: t.id,
				automatic: !0
			});
		} catch (e) {
			r = Ry(e);
		}
		t === this.sent && (this.isSaving = !1, this.failure = r, await this.keepFocus());
	}
	async keepFocus() {
		let e = this.shadowRoot?.activeElement;
		await this.updateComplete, e && !e.isConnected && this.text?.focus();
	}
	renderHint(e, t, n = F) {
		return P`
      <ha-alert
        class="hint"
        alert-type=${e}
        dismissable
        @alert-dismissed-clicked=${this.close}
      >
        <div class="hint-text" role="group" tabindex="0">${t}</div>
        ${n}
      </ha-alert>
    `;
	}
	renderButton(e) {
		return P`
      <div class="actions">
        <ha-button
          appearance="filled"
          aria-busy=${this.isSaving ? "true" : "false"}
          @click=${this.keep}
        >
          <span class="label">
            ${A.displays.offer.keep(e.name)}
          </span>
        </ha-button>
      </div>
    `;
	}
	renderOffer(e) {
		let t = A.displays.offer, { sent: n, dashboards: r, failure: i } = this, a = Fy(e, n.id, r);
		if (!a && !this.canKeep) return F;
		let o = a ? t.returns(e.name, a) : t.ask;
		return this.renderHint("info", P`
        ${i ? P`
                <p role="alert">${i}</p>
              ` : F}
        <p>${o}</p>
      `, this.canKeep ? this.renderButton(e) : F);
	}
	render() {
		let e = this.watch.find(this.sent.display.deviceId);
		if (!e || this.watch.news?.error) return F;
		let t = Iy(e, this.sent.id);
		return t && this.isAccepted && !this.isSaving ? this.renderHint("success", A.displays.offer.kept(e.name)) : t && !this.isSaving ? F : this.renderOffer(e);
	}
};
q([R({ attribute: !1 })], yT.prototype, "hass", void 0), q([R({ attribute: !1 })], yT.prototype, "sent", void 0), q([R({ attribute: !1 })], yT.prototype, "dashboards", void 0), q([R({ type: Boolean })], yT.prototype, "canKeep", void 0), q([z()], yT.prototype, "isSaving", void 0), q([z()], yT.prototype, "isAccepted", void 0), q([z()], yT.prototype, "failure", void 0), q([B(".hint-text")], yT.prototype, "text", void 0), yT = q([L("ods-update-offer")], yT);
//#endregion
//#region src/ods-layout-picker.ts
var bT = {
	width: 56,
	height: 40
}, xT = 3, ST = 22, CT = (e) => {
	let t = Math.min(bT.width / e.width, bT.height / e.height);
	return {
		width: Math.round(Math.max(e.width * t, ST)),
		height: Math.round(Math.max(e.height * t, ST))
	};
}, wT = class extends I {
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
		return Sv(this.space, this.layout.gap, this.layout);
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
		t instanceof Element && QC(e, t);
	}
	pick(e) {
		U(this, "ready-made-pick", { layout: e });
	}
	renderRegion(e, t, n) {
		let r = (n.width + xT) / t.columns, i = (n.height + xT) / t.rows;
		return yf`
      <rect
        x=${e.column * r + .5}
        y=${e.row * i + .5}
        width=${e.columnSpan * r - xT - 1}
        height=${e.rowSpan * i - xT - 1}
        rx="2"
      ></rect>
    `;
	}
	renderPicture(e) {
		let t = CT(this.space);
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
        <span>${_v(e.id)}</span>
      </button>
    `;
	}
	render() {
		let { offered: e } = this, t = yv(this.layout)?.id, n = this.tabStop(e, t);
		return P`
      <div
        class="layouts"
        role="radiogroup"
        aria-label=${A.basic.readyMadeHeading}
        @keydown=${this.onKeyDown}
        @focusout=${this.onFocusOut}
      >
        ${Bw(e, ({ id: e }) => e, (e) => this.renderLayout(e, e.id === t, e.id === n))}
      </div>
    `;
	}
};
q([R({ attribute: !1 })], wT.prototype, "space", void 0), q([R({ attribute: !1 })], wT.prototype, "layout", void 0), q([z()], wT.prototype, "focusedId", void 0), wT = q([L("ods-layout-picker")], wT);
//#endregion
//#region src/ods-layout-panel.ts
var TT = (e) => e === "columns" || e === "rows" || e === "gap", ET = "padding", DT = 1024, OT = class extends I {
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
		n === "" || !Number.isFinite(r) || (TT(t) && U(this, "grid-change", { [t]: this.withinLimits(t, r) }), t === ET && U(this, "display-number-change", {
			key: ET,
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
          ${this.renderField(ET, r, A.fields.padding, 0, DT)}
        </div>
      </div>
    `;
	}
	renderRegions() {
		return P`
      <div class="section">
        <h3>${A.basic.regionsHeading}</h3>
        <span class="count">
          ${A.basic.regionCount(l_(this.layout).length)}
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
q([R({ attribute: !1 })], OT.prototype, "layout", void 0), q([R({ attribute: !1 })], OT.prototype, "limits", void 0), q([R({ attribute: !1 })], OT.prototype, "display", void 0), OT = q([L("ods-layout-panel")], OT);
//#endregion
//#region src/ods-quiet-hours.ts
var kT = {
	from: "22:00",
	to: "06:00"
}, AT = class extends I {
	constructor(...e) {
		super(...e), this.hours = null, this.isSame = !1;
	}
	static {
		this.styles = [
			W,
			Qb,
			$b,
			N`
      :host {
        display: grid;
        gap: 6px;
      }
      .value-fields {
        margin: 0;
      }
      p {
        margin: 0;
      }
    `
		];
	}
	get field() {
		return {
			key: "quietHours",
			label: A.displays.quietHours,
			shape: "boolean",
			section: "layout"
		};
	}
	onSwitch(e) {
		e.stopPropagation(), this.isSame = !1;
		let t = e.detail.value ? kT : null;
		U(this, "quiet-hours-change", { hours: t });
	}
	onTime(e, t) {
		let { hours: n } = this, r = uh(t);
		if (!n || r === n[e]) return;
		let i = {
			...n,
			[e]: r
		};
		this.isSame = i.from === i.to, r !== "" && !this.isSame && U(this, "quiet-hours-change", { hours: i }), this.requestUpdate();
	}
	onKeyDown(e, t) {
		t.key === "Enter" && this.onTime(e, t);
	}
	renderTime(e, t, n) {
		return P`
      <label class="box">
        <span class="inner-label">${t}</span>
        <input
          type="time"
          .value=${DS(n)}
          @blur=${(t) => this.onTime(e, t)}
          @keydown=${(t) => this.onKeyDown(e, t)}
        />
      </label>
    `;
	}
	renderTimes() {
		let { hours: e } = this;
		if (!e) return F;
		let t = A.displays;
		return P`
      <div
        class="value-fields"
        role="group"
        aria-label=${A.displays.quietHours}
      >
        ${this.renderTime("from", t.quietFrom, e.from)}
        ${this.renderTime("to", t.quietTo, e.to)}
      </div>
      ${this.isSame ? P`
              <ha-alert alert-type="error">${t.quietSame}</ha-alert>
            ` : F}
    `;
	}
	render() {
		return P`
      <ods-value-field
        .field=${this.field}
        .value=${this.hours !== null}
        @primitive-field-change=${this.onSwitch}
      ></ods-value-field>
      ${this.renderTimes()}
      <p class="field-help">${A.displays.quietHelp}</p>
    `;
	}
};
q([R({
	attribute: !1,
	hasChanged: (e, t) => e?.from !== t?.from || e?.to !== t?.to
})], AT.prototype, "hours", void 0), q([z()], AT.prototype, "isSame", void 0), AT = q([L("ods-quiet-hours")], AT);
//#endregion
//#region src/ods-display-card.ts
var jT = "default", MT = class extends I {
	constructor(...e) {
		super(...e), this.failure = "";
	}
	static {
		this.styles = [
			W,
			Qb,
			$b,
			N`
      :host {
        display: grid;
        align-content: start;
        gap: 12px;
        min-width: 0;
        padding: 14px 16px 16px;
        border: 1px solid var(--studio-border);
        border-radius: 13px;
        background: var(--studio-surface);
      }
      h2,
      p,
      dl,
      dd {
        margin: 0;
      }
      h2 {
        overflow-wrap: anywhere;
        font-size: 15px;
      }
      header p {
        margin-top: 3px;
        color: var(--studio-muted);
        font-size: 12px;
      }
      dl {
        display: grid;
        gap: 8px;
        font-size: 12px;
        line-height: 1.45;
      }
      dt {
        color: var(--studio-muted);
        font-size: 11px;
      }
      dd {
        overflow-wrap: anywhere;
      }
      .more {
        display: grid;
        gap: 10px;
        margin-top: 10px;
      }
      .value-fields {
        margin: 0;
      }
      .only {
        display: inline-block;
        margin-inline-end: 4px;
        padding: 1px 7px;
        border-radius: 999px;
        background: var(--studio-accent-soft);
        color: var(--studio-text);
        font-weight: 700;
      }
      ha-alert {
        display: block;
      }
    `
		];
	}
	onDashboard(e) {
		let t = uh(e);
		U(this, "schedule-change", { changes: { dashboardId: t } }), this.requestUpdate();
	}
	onAutomatic(e) {
		e.stopPropagation();
		let t = !!e.detail.value;
		U(this, "schedule-change", { changes: { automatic: t } });
	}
	onInterval(e, t) {
		t.stopPropagation();
		let { value: n } = t.detail, r = n === jT ? null : Number(n);
		U(this, "schedule-change", { changes: { [e]: r } });
	}
	onQuietHours(e) {
		e.stopPropagation();
		let t = e.detail.hours;
		U(this, "schedule-change", { changes: { quietHours: t } });
	}
	renderHeader() {
		let { name: e, isLoaded: t, width: n, height: r, power: i } = this.display;
		return P`
      <header>
        <h2>${e}</h2>
        <p>${[...t && n !== null && r !== null ? [A.common.sizeInPixels(n, r)] : [A.displays.unreachable], A.displays.power[i]].join(" · ")}</p>
      </header>
    `;
	}
	renderAlerts() {
		let { display: e, failure: t } = this;
		return P`
      ${t ? P`
              <ha-alert alert-type="error">${t}</ha-alert>
            ` : F}
      ${e.error ? P`
              <ha-alert alert-type="warning">
                ${A.displays.damaged}
              </ha-alert>
            ` : F}
    `;
	}
	renderDashboard() {
		let e = A.displays, t = jy(this.display, this.stored);
		if (t.length === 0) return P`
        <p class="field-help">${e.noneFits}</p>
      `;
		let n = yy(this.display).dashboardId ?? "", r = (e) => DS(e === n);
		return P`
      <label>
        <span class="field-label">${e.dashboard}</span>
        <span class="box">
          <select @change=${this.onDashboard}>
            ${n ? F : P`
                    <option value="" disabled .selected=${r("")}>
                      ${e.choose}
                    </option>
                  `}
            ${t.map(({ value: e, label: t }) => P`
                <option value=${e} .selected=${r(e)}>
                  ${t}
                </option>
              `)}
          </select>
        </span>
      </label>
    `;
	}
	renderAutomatic() {
		let { automatic: e, dashboardId: t } = yy(this.display);
		return P`
      <ods-value-field
        .field=${{
			key: "automatic",
			label: A.displays.automatic,
			shape: "boolean",
			section: "layout"
		}}
        .value=${e}
        .disabled=${t === null}
        @primitive-field-change=${this.onAutomatic}
      ></ods-value-field>
    `;
	}
	renderTimes() {
		let e = A.displays, t = Pv(this.hass), n = Iv(this.display.lastDeliveredAt, t), r = Py(this.display, this.stored, t);
		return P`
      <dl>
        <div class="last">
          <dt>${e.lastUpdate}</dt>
          <dd>${n || e.never}</dd>
        </div>
        ${r ? P`
                <div class="next">
                  <dt>${e.next}</dt>
                  <dd>${r}</dd>
                </div>
              ` : F}
      </dl>
    `;
	}
	renderInterval(e, t, n) {
		let r = n.map((e) => [String(e.value ?? jT), e.label]);
		return P`
      <ods-value-field
        class="value-field"
        .field=${{
			key: e,
			label: t,
			shape: "enum",
			section: "layout",
			options: r.map(([e]) => e),
			optionLabels: Object.fromEntries(r)
		}}
        .value=${String(yy(this.display)[e] ?? jT)}
        @primitive-field-change=${(t) => this.onInterval(e, t)}
      ></ods-value-field>
    `;
	}
	renderBatteryWarning() {
		if (!xy(this.display)) return F;
		let { batteryWarning: e, maybeBatteryWarning: t } = A.displays;
		return P`
      <ha-alert alert-type="warning">
        ${this.display.power === "battery" ? e : t}
      </ha-alert>
    `;
	}
	renderIntervals() {
		let { display: e } = this, { language: t } = this.hass, n = A.displays;
		return P`
      <div class="value-fields">
        ${this.renderInterval("minimumMinutes", n.shortest, Ey(e, t))}
        ${this.renderInterval("longestMinutes", n.longest, Dy(e, t))}
      </div>
      ${this.renderBatteryWarning()}
      <p class="field-help">${n.intervalHelp}</p>
    `;
	}
	renderMore() {
		let e = A.displays;
		return P`
      <details class="disclosure">
        <summary>${e.more}</summary>
        <div class="more">
          ${this.renderIntervals()}
          <ods-quiet-hours
            .hours=${yy(this.display).quietHours}
            @quiet-hours-change=${this.onQuietHours}
          ></ods-quiet-hours>
          <p class="field-help">
            <span class="only">${e.studioOnly}</span>
            ${e.studioOnlyHelp}
          </p>
        </div>
      </details>
    `;
	}
	render() {
		return P`
      ${this.renderHeader()} ${this.renderAlerts()} ${this.renderDashboard()}
      ${this.renderAutomatic()} ${this.renderTimes()} ${this.renderMore()}
    `;
	}
};
q([R({ attribute: !1 })], MT.prototype, "hass", void 0), q([R({ attribute: !1 })], MT.prototype, "display", void 0), q([R({ attribute: !1 })], MT.prototype, "stored", void 0), q([R()], MT.prototype, "failure", void 0), MT = q([L("ods-display-card")], MT);
//#endregion
//#region src/schedule-changes.ts
var NT = class {
	constructor(e) {
		this.sent = [], this.failures = /* @__PURE__ */ new Map(), this.onChange = e;
	}
	applyTo(e) {
		let t = this.sent.filter(({ deviceId: t }) => t === e.deviceId);
		if (t.length === 0) return e;
		let n = Object.assign({ ...yy(e) }, ...t.map(({ changes: e }) => e));
		return {
			...e,
			schedule: n
		};
	}
	failureOf(e) {
		return this.failures.get(e) ?? "";
	}
	async send(e, t, n) {
		let { deviceId: r } = t, i = Sy(this.applyTo(t), n), a = {
			deviceId: r,
			changes: i
		};
		this.sent = [...this.sent, a], this.failures.delete(r), this.onChange();
		try {
			await Gg(e, r, i);
		} catch (e) {
			this.failures.set(r, Ry(e));
		}
		this.sent = this.sent.filter((e) => e !== a), this.onChange();
	}
}, PT = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.broken = [], this.watch = new dT(this), this.changes = new NT(() => this.requestUpdate());
	}
	static {
		this.styles = [W, N`
      :host {
        display: grid;
        gap: 14px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
        align-items: start;
        gap: 14px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 13px;
      }
      ha-alert p {
        margin-bottom: 8px;
        color: inherit;
      }
      a {
        color: var(--studio-accent);
        font-weight: 500;
      }
    `];
	}
	onChange(e, t) {
		this.hass && this.changes.send(this.hass, e, t.detail.changes);
	}
	renderRefused() {
		return this.watch.isRefused ? P`
      <ha-alert alert-type="warning">${A.displays.loadFailed}</ha-alert>
    ` : F;
	}
	renderNone() {
		return P`
      <ha-alert alert-type="info">
        <p>${A.displays.none}</p>
        <a href=${lT}>${A.displays.openIntegrations}</a>
      </ha-alert>
    `;
	}
	renderCard(e) {
		return P`
      <li>
        <ods-display-card
          data-display=${e.deviceId}
          .hass=${this.hass}
          .display=${this.changes.applyTo(e)}
          .stored=${{
			dashboards: this.dashboards,
			broken: this.broken
		}}
          .failure=${this.changes.failureOf(e.deviceId)}
          @schedule-change=${(t) => this.onChange(e, t)}
        ></ods-display-card>
      </li>
    `;
	}
	renderDisplays() {
		let { news: e, isRefused: t } = this.watch;
		return e ? e.error ? P`
        <ha-alert alert-type="error">${A.displays.unreadable}</ha-alert>
      ` : e.displays.length === 0 ? this.renderNone() : P`
      <ul class="grid">
        ${Bw(e.displays, ({ deviceId: e }) => e, (e) => this.renderCard(e))}
      </ul>
    ` : P`
        <p role="status">${t ? F : A.displays.loading}</p>
      `;
	}
	render() {
		return P`
      ${this.renderRefused()} ${this.renderDisplays()}
    `;
	}
};
q([R({ attribute: !1 })], PT.prototype, "hass", void 0), q([R({ attribute: !1 })], PT.prototype, "dashboards", void 0), q([R({ attribute: !1 })], PT.prototype, "broken", void 0), PT = q([L("ods-settings-displays")], PT);
//#endregion
//#region src/ods-settings-fonts.ts
var FT = 6, IT = (e, t) => {
	let n = Wh(e);
	return (n ? A.settings.fonts.errors[n] : void 0) ?? H(e, t);
}, LT = class extends I {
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
			this.show(await $g(this.hass));
		} catch (e) {
			this.error = H(e, A.settings.fonts.loadFailed);
		}
	}
	willUpdate(e) {
		e.has("hass") && this.fonts.length === 0 && this.refresh();
	}
	show(e) {
		this.fonts = e, i_(e);
	}
	async installFile(e) {
		if (this.hass) {
			if (!Qh(e.name)) {
				this.error = A.settings.fonts.notFontFile(e.name);
				return;
			}
			if (e.size > 2097152) {
				this.error = A.settings.fonts.errors.invalid_size;
				return;
			}
			try {
				let t = await $h(e);
				this.show(await e_(this.hass, e.name, t));
			} catch (e) {
				this.error = IT(e, A.settings.fonts.installFailed);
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
				this.show(await t_(this.hass, e.name, !0));
			} catch (e) {
				this.error = IT(e, A.settings.fonts.removeFailed);
			}
		}
	}
	removalBody(e) {
		if (e.usedBy.length === 0) return A.settings.fonts.removeUnusedBody;
		let t = e.usedBy.slice(0, FT).map((e) => e.name).join(", "), n = e.usedBy.length - FT;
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
          ${A.settings.fonts.limit(eg(Zh))}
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
          accept=${Xh}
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
          <span class="file">${e.name} · ${eg(e.size)}</span>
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
q([R({ attribute: !1 })], LT.prototype, "hass", void 0), q([z()], LT.prototype, "fonts", void 0), q([z()], LT.prototype, "error", void 0), q([z()], LT.prototype, "busy", void 0), q([z()], LT.prototype, "dragging", void 0), q([z()], LT.prototype, "removing", void 0), LT = q([L("ods-settings-fonts")], LT);
//#endregion
//#region src/settings-stats.ts
var RT = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) for (let e of l(n.items)) {
		if (e.kind !== "widget") continue;
		let n = e.widget.type;
		t.set(n, (t.get(n) ?? 0) + 1);
	}
	return t;
}, zT = (e, t) => {
	let n = new Map(t.map((e) => [e.id, e.name])), r = [...RT(e)].map(([e, t]) => ({
		id: e,
		name: n.get(e) ?? e,
		count: t
	})).sort((e, t) => t.count - e.count || e.name.localeCompare(t.name));
	return {
		dashboards: e.length,
		elements: e.reduce((e, t) => e + l(t.items).length, 0),
		widgetUse: r
	};
}, BT = class extends I {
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
		let e = zT(this.dashboards, this.widgets), t = A.settings.overview;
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
q([R({ attribute: !1 })], BT.prototype, "dashboards", void 0), q([R({ attribute: !1 })], BT.prototype, "widgets", void 0), q([R({ type: Number })], BT.prototype, "fontCount", void 0), BT = q([L("ods-settings-overview")], BT);
//#endregion
//#region src/ods-settings-widgets.ts
var VT = class extends I {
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
q([R({ attribute: !1 })], VT.prototype, "widgets", void 0), q([R({ attribute: !1 })], VT.prototype, "errors", void 0), VT = q([L("ods-settings-widgets")], VT);
//#endregion
//#region src/ods-settings.ts
var HT = () => ({
	overview: {
		text: A.settings.about.overview,
		abilities: []
	},
	displays: {
		text: A.settings.about.displays,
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
}), UT = () => [
	{
		id: "overview",
		label: A.settings.tabs.overview,
		icon: "mdi:view-dashboard-outline"
	},
	{
		id: "displays",
		label: A.settings.tabs.displays,
		icon: "mdi:monitor"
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
], WT = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.widgets = [], this.widgetErrors = [], this.tab = "overview", this.fontCount = 0;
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
        flex-wrap: wrap;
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
			this.fontCount = (await r_(this.hass)).length;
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
		let e = HT()[this.tab];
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
		return this.tab === "displays" ? P`
        <ods-settings-displays
          .hass=${this.hass}
          .dashboards=${this.dashboards}
          .broken=${this.brokenDashboards}
        ></ods-settings-displays>
      ` : this.tab === "fonts" ? P`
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
          ${UT().map((e) => this.renderTab(e))}
        </nav>
        <div class="body" role="tabpanel">
          ${this.renderAbout()} ${this.renderBody()}
        </div>
      </main>
    `;
	}
};
q([R({ attribute: !1 })], WT.prototype, "hass", void 0), q([R({ attribute: !1 })], WT.prototype, "dashboards", void 0), q([R({ attribute: !1 })], WT.prototype, "brokenDashboards", void 0), q([R({ attribute: !1 })], WT.prototype, "widgets", void 0), q([R({ attribute: !1 })], WT.prototype, "widgetErrors", void 0), q([z()], WT.prototype, "tab", void 0), q([z()], WT.prototype, "fontCount", void 0), WT = q([L("ods-settings")], WT);
//#endregion
//#region src/ods-export-button.ts
var GT = [{
	format: "json",
	icon: "mdi:code-json"
}, {
	format: "yaml",
	icon: "mdi:format-list-bulleted-type"
}], KT = 190, qT = class extends I {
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
        .width=${KT}
        @popover-close=${this.close}
      >
        ${GT.map(({ format: e, icon: t }) => P`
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
q([z()], qT.prototype, "anchor", void 0), q([B(".format")], qT.prototype, "firstFormat", void 0), qT = q([L("ods-export-button")], qT);
//#endregion
//#region src/ods-header.ts
var JT = class extends I {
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
		U(this, "dashboard-name-change", { name: uh(e) });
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
q([R({ attribute: !1 })], JT.prototype, "dashboard", void 0), q([R()], JT.prototype, "deviceName", void 0), q([R()], JT.prototype, "view", void 0), q([R({ type: Boolean })], JT.prototype, "dirty", void 0), q([R({ type: Boolean })], JT.prototype, "saving", void 0), q([R({ type: Boolean })], JT.prototype, "sending", void 0), q([B(".display-button")], JT.prototype, "displayButton", void 0), JT = q([L("ods-header")], JT);
//#endregion
//#region src/item-labels.ts
var YT = (e, t, n) => {
	if (e.kind === "widget") return t.find((t) => t.id === e.widget.type);
	if (e.kind !== "container") return n.find((t) => t.type === e.primitive.type);
}, XT = (e, t, n) => e.kind === "container" ? e.grouped ? "mdi:group" : "mdi:select-all" : YT(e, t, n)?.icon ?? "mdi:puzzle", ZT = (e, t) => JSON.stringify(e ?? null) === JSON.stringify(t ?? null), QT = (e, t, n = {}) => e.filter((e) => e.key in n || !ZT(t[e.key], e.default)), $T = (e) => Object.fromEntries(e.map((e) => [e.key, e.default ?? null])), eE = "{{  }}", tE = class extends I {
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
		t instanceof HTMLInputElement && t.type === "text" && t.value.trimStart().startsWith("{") && (this.focusEditor = !0, this.change(eE));
	}
	onEditorChange(e) {
		if (!(e.target instanceof HTMLTextAreaElement)) return;
		let t = e.target.value;
		this.change(Fe(t) ? t : null);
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
q([R()], tE.prototype, "label", void 0), q([R()], tE.prototype, "fieldKey", void 0), q([R()], tE.prototype, "expression", void 0), q([R({ type: Boolean })], tE.prototype, "disabled", void 0), q([B("textarea")], tE.prototype, "editor", void 0), tE = q([L("ods-expression-field")], tE);
//#endregion
//#region src/ods-size-field.ts
var nE = class extends I {
	constructor(...e) {
		super(...e), this.label = "", this.disabled = !1, this.focusNumber = !1;
	}
	static {
		this.styles = [
			W,
			Qb,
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
		return Rs(this.value);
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
		this.change(t === "" ? null : Us(this.key, this.unit, Number(t), this.context));
	}
	onUnitChange(e) {
		let t = js.find((t) => t === uh(e));
		t && this.change(Ys(this.key, t, this.value, this.context));
	}
	reset() {
		this.focusNumber = !0, this.change(null);
	}
	unitLabel(e) {
		if (e !== "auto") return e;
		let { auto: t, noLimit: n } = A.layoutRules;
		return Fs(this.key) ? n : t;
	}
	renderUnit() {
		return P`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <select
          aria-label=${A.layoutRules.unitOf(this.label)}
          .disabled=${this.disabled}
          @change=${this.onUnitChange}
        >
          ${js.map((e) => P`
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
		let { removeLimit: e, resetSize: t } = A.layoutRules, n = (Fs(this.key) ? e : t)(this.label);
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
		let e = this.unit === "auto" && !Fs(this.key) ? Ws(this.key, this.context) : void 0;
		return P`
      <ods-property-field
        .label=${this.label}
        .fieldKey=${this.key}
        .value=${zs(this.value)}
        .placeholder=${e === void 0 ? "" : String(e)}
        .min=${0}
        .max=${Bs(this.key, this.unit, this.context)}
        .decimal=${!0}
        .disabled=${this.disabled}
        @field-change=${this.onNumberChange}
      ></ods-property-field>
      ${this.renderUnit()} ${this.renderReset()}
    `;
	}
};
q([R()], nE.prototype, "label", void 0), q([R({ attribute: !1 })], nE.prototype, "key", void 0), q([R({ attribute: !1 })], nE.prototype, "value", void 0), q([R({ attribute: !1 })], nE.prototype, "context", void 0), q([R({ type: Boolean })], nE.prototype, "disabled", void 0), q([B("ods-property-field")], nE.prototype, "number", void 0), nE = q([L("ods-size-field")], nE);
//#endregion
//#region src/ods-yaml-rules.ts
var rE = class extends I {
	constructor(...e) {
		super(...e), this.rules = [], this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			$b,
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
q([R({ attribute: !1 })], rE.prototype, "rules", void 0), q([R({ type: Boolean })], rE.prototype, "disabled", void 0), rE = q([L("ods-yaml-rules")], rE);
//#endregion
//#region src/ods-child-rules.ts
var iE = class extends I {
	constructor(...e) {
		super(...e), this.limitsOpen = !1;
	}
	static {
		this.styles = [
			W,
			$b,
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
		let t = As.some((e) => this.rules[e] !== void 0);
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
		let { value: t } = e.detail, n = ys(this.context.layout, this.item).find((t) => t.key === e.detail.key)?.key, r = typeof t == "boolean" ? Number(t) : t;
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
		let e = A.fields, t = ys(this.context.layout, this.item), n = Cs(this.item).filter(({ key: e }) => be(e));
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
        .rules=${n}
        .disabled=${this.item.locked}
        @layout-rule-change=${this.onTakenOut}
      ></ods-yaml-rules>
    `;
	}
};
q([R({ attribute: !1 })], iE.prototype, "item", void 0), q([R({ attribute: !1 })], iE.prototype, "context", void 0), q([z()], iE.prototype, "limitsOpen", void 0), iE = q([L("ods-child-rules")], iE);
//#endregion
//#region src/ods-layout-rules.ts
var aE = class extends I {
	constructor(...e) {
		super(...e), this.primitives = [], this.gapsOpen = !1;
	}
	static {
		this.styles = [
			W,
			$b,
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
		this.focusNext = ls().key;
	}
	onChoice(e) {
		e.stopPropagation();
		let { value: t } = e.detail, n = Xo.find((e) => e === t);
		this.refusedLayout = void 0, !(!n || n === os(this.rules)) && (!r(this.item) && this.refused ? this.refusedLayout = n : U(this, "layout-choose", { choice: n }));
	}
	onGapsToggle(e) {
		e.currentTarget instanceof HTMLDetailsElement && (this.gapsOpen = e.currentTarget.open);
	}
	get refused() {
		return nc(this.item.children, this.primitives);
	}
	renderRefusal() {
		let { refused: e, refusedLayout: t } = this;
		return !e || !t || r(this.item) ? F : P`
      <p class="field-help refusal" role="alert">
        ${Sl(e, t)}
      </p>
    `;
	}
	renderChoice() {
		let e = os(this.rules);
		return P`
      <div class="value-field wide">
        <ods-value-field
          .field=${ls()}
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
		let t = Cs(this.item).find(({ key: t }) => t === e.key);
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
          ${ds(this.rules).map((e) => this.renderField(e))}
        </div>
        ${n ? P`
                <p class="field-help">${A.layoutRules.gapUnused}</p>
              ` : F}
      </details>
    `;
	}
	renderRules() {
		let e = hs(as(this.rules)), t = Cs(this.item).filter(({ key: e, replacement: t }) => t === void 0 && !be(e));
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
		let e = r(this.item), t = e ? us() : [];
		return P`
      <div class="value-fields">
        ${this.renderChoice()}
        ${t.map((e) => this.renderField(e))}
      </div>
      ${e ? this.renderRules() : F}
    `;
	}
};
q([R({ attribute: !1 })], aE.prototype, "item", void 0), q([R({ attribute: !1 })], aE.prototype, "primitives", void 0), q([z()], aE.prototype, "gapsOpen", void 0), q([z()], aE.prototype, "refusedLayout", void 0), aE = q([L("ods-layout-rules")], aE);
//#endregion
//#region src/structure-model.ts
var oE = (e, t) => `${e.name} ${kc(e)}`.toLocaleLowerCase().includes(t), sE = (e, t) => {
	let n = /* @__PURE__ */ new Set();
	for (let r of l(e)) if (oE(r, t)) {
		n.add(r.id);
		for (let t of d(e, r.id)) n.add(t.id);
	}
	return n;
}, cE = (e, n, r, i, o) => a(e, o).flatMap((e) => {
	if (i && !i.has(e.id)) return [];
	let a = {
		item: e,
		depth: n
	};
	return t(e) && (i || !r.has(e.id)) ? [a, ...cE(e.children, n + 1, r, i, e)] : [a];
}), lE = (e, t, n = "") => {
	let r = n.trim().toLocaleLowerCase();
	return cE(e, 0, t, r ? sE(e, r) : void 0);
}, uE = (e, t) => t && e >= .25 && e <= .75 ? "inside" : e < .5 ? "before" : "after", dE = (e, t, n) => {
	let r = e.findIndex((e) => e.item.id === t);
	return r < 0 ? e[0] : e[Math.min(e.length - 1, Math.max(0, r + n))];
}, fE = 4, pE = 16, mE = (e) => {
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
        padding: 2px 3px 2px calc(var(--depth, 0) * ${pE}px + 3px);
        border: 1px solid transparent;
        border-radius: 5px;
      }
      .layer-row[data-depth]:not([data-depth="0"])::after {
        content: "";
        position: absolute;
        left: calc(var(--depth) * ${pE}px - 5px);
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
		this.searchText = uh(e);
	}
	startRename(e) {
		this.renamingId = e.id, this.updateComplete.then(() => this.shadowRoot?.querySelector(".rename")?.select());
	}
	commitRename(e, t) {
		this.renamingId === t.id && (this.renamingId = "", U(this, "item-rename", {
			itemId: t.id,
			name: uh(e)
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
		this.stopGesture = dS({
			origin: e,
			threshold: fE,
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
		let o = r.getBoundingClientRect(), s = uE((e.clientY - o.top) / o.height, t(a)), l = Ne(this.items, a.id, s);
		if (this.policy.allows("structure", [n], l)) return {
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
			additive: bh(e)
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
		return e.key === " " && vh(e, this.focusSource.isPointer);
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
		let t = lE(this.items, this.collapsed, this.searchText), n = c(this.items, this.selectedItemId);
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			let n = dE(t, this.selectedItemId, e.key === "ArrowDown" ? 1 : -1);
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
			...up(t),
			policy: this.policy
		}, r = kp(e);
		if (!r.isEnabled(n)) return F;
		let i = Fp(r, n, yh());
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
		let { item: n, depth: r } = e, i = this.dropTarget?.itemId === n.id ? this.dropTarget.zone : void 0, a = yx({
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
          .icon=${XT(n, this.widgets, this.primitives)}
        ></ha-icon>
        <span>${this.renderName(n)} ${this.renderCaption(n)}</span>
        <div class="layer-actions">
          ${mE(n).map((e) => this.renderCommandButton(e, n))}
        </div>
      </div>
    `;
	}
	renderRootRow() {
		let e = this.dropTarget?.itemId === "" && this.dropTarget.zone === "inside";
		return P`
      <div
        class=${yx({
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
		let e = lE(this.items, this.collapsed, this.searchText);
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
var hE = 340, gE = 560, _E = () => ({
	key: "background",
	label: A.fields.background,
	shape: "color",
	section: "appearance"
}), vE = (e) => {
	let { pictureWidth: t, pictureHeight: n } = A.fields;
	return e.key === "xsize" ? {
		...e,
		label: t
	} : e.key === "ysize" ? {
		...e,
		label: n
	} : e;
}, yE = ["padding", "snapSize"], bE = (e) => yE.some((t) => t === e), xE = (e) => e.label, Q = class extends I {
	constructor(...e) {
		super(...e), this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.renameRequestId = "", this.collapsed = !1, this.width = 350, this.showCorners = !1;
	}
	static {
		this.styles = [
			W,
			G,
			$b,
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
		this.stopGesture = dS({
			origin: e,
			onMove: (e) => {
				let r = n + t - e.clientX;
				U(this, "inspector-resize", { width: S(r, hE, gE) });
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
		n !== void 0 && bE(t) && U(this, "display-number-change", {
			key: t,
			value: n
		});
	}
	onPicksChange(e, t, n) {
		let r = n.widget.sources[t.key] ?? [], i = e.detail.value[t.key];
		U(this, "widget-picks-change", {
			sourceKey: t.key,
			picks: Ec(r, i)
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
          ${yb(e)}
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
        .field=${_E()}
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
		let n = this.policy.allows(Ae(e.key), [t.id]), r = P`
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
		return this.renderExpressible(e, Pe, A.expression.visibleLabel, P`
        <span class="field-help">${A.expression.alwaysVisible}</span>
      `);
	}
	renderCornerToggle(e) {
		return Ho(e, this.primitives) ? P`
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
		let t = nd(e, this.primitives), n = e.locked || t.position.length > 0;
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
		xs(e.detail.key) && this.layoutRules?.focusLayout();
	}
	renderArranged(e, t) {
		let n = ({ key: t }) => this.policy.allows(Ae(t), [e.id]), { grid: r, extra: i } = Uo(e, this.dashboard, this.primitives), a = [...r, ...i].filter(n).map(vE), o = tc(e, t, as(t.layoutRules ?? {}), this.dashboard.display, this.preview?.itemBounds);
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
		let { grid: n, extra: r } = Uo(e, this.dashboard, this.primitives, this.showCorners);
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
			selector: hc(e.selector, this.dashboard.display.palette)
		};
	}
	renderWidgetField(e, t, n) {
		let r = yc(e);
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
          .computeLabel=${xE}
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
			picks: Dc(a, n, { [r]: i }, t)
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
          .data=${{ [t.key]: Tc(t, n) }}
          .schema=${[this.formSchema(t, t.required)]}
          .computeLabel=${xE}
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
		let r = QT(t.fields.filter((e) => e.default !== void 0), e.widget.options);
		return P`
      <details class="inspector-section" ?open=${n}>
        ${this.renderResettableSummary(t.section, r.length > 0, () => U(this, "widget-options-change", { value: $T(r) }))}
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
      ${Oc(t.options, this.dashboard.timeFormat).map((t, n) => this.renderOptionSection(e, t, n === 0))}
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
        ${Jo(e, this.primitives, t).filter(n).map((t) => this.renderValueField(e, t))}
      </div>
    `;
	}
	renderAdvancedFields(e) {
		let t = Jo(e, this.primitives, "appearance").filter((e) => e.advanced);
		return t.length === 0 ? F : P`
      <details class="disclosure" ?open=${QT(t, { ...e.primitive }, e.expressions).length > 0}>
        <summary>${A.inspector.advanced}</summary>
        ${this.renderValueFields(e, "appearance", ({ advanced: e }) => !!e)}
      </details>
    `;
	}
	renderAppearance(e) {
		let t = QT(Jo(e, this.primitives, "appearance").filter((e) => !e.required || e.default !== void 0), { ...e.primitive }, e.expressions);
		return P`
      <details class="inspector-section" open>
        ${this.renderResettableSummary(A.inspector.appearance, t.length > 0, () => U(this, "primitive-fields-reset", { values: $T(t) }))}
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
			...xu(e),
			[n]: r
		} });
	}
	renderBackgroundField(e, t) {
		let n = xu(e);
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
            ${bu().map((t) => this.renderBackgroundField(e, t))}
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
      ${this.renderHeader(e.name, A.inspector.subtitle(this.kindOf(e), e.locked), XT(e, this.widgets, this.primitives))}
      ${this.renderSelectionWarnings()} ${this.renderGroupedChip(e)}
      ${this.renderLockedNotice(e)} ${this.renderItemSections(e)}
      ${this.renderMetrics()}
    `;
	}
	renderMultiInspector() {
		let e = this.selectedItemIds.length, t = cS(this.dashboard, this.selectedItemIds, (e) => this.preview?.itemBounds[e.id]);
		return P`
      ${this.renderHeader(A.inspector.selectedElements(e), A.inspector.selectionHint, "mdi:select-multiple")}
      ${this.renderSelectionWarnings()}
      ${this.policy.allows("drag", this.selectedItemIds) ? F : this.renderLayoutNotice(A.inspector.automaticSelection, this.selectedItemIds)}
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
var SE = (e, t) => {
	let n = t.trim().toLocaleLowerCase();
	return n ? e.filter((e) => `${e.name} ${e.description}`.toLocaleLowerCase().includes(n)) : e;
}, CE = [
	"text",
	"shapes",
	"media",
	"data",
	"debug"
], wE = (e) => {
	let t = [...CE], n = [...new Set(e.map((e) => e.category).filter((e) => !t.includes(e)))];
	return [...t, ...n].map((t) => ({
		id: t,
		entries: e.filter((e) => e.category === t)
	})).filter((e) => e.entries.length > 0);
}, TE = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) t.set(n.category, [...t.get(n.category) ?? [], n]);
	return [...t.entries()];
}, EE = 4, DE = () => ({
	id: "container",
	name: A.library.container,
	description: A.library.containerHint,
	icon: "mdi:select-all"
}), OE = class extends I {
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
		let r = e.currentTarget.getBoundingClientRect(), i = e.clientX - r.left, a = e.clientY - r.top;
		this.stopGesture = dS({
			origin: e,
			threshold: EE,
			onActivate: () => U(this, "catalog-drag", { active: !0 }),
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
			},
			onEnd: (e, n) => {
				this.ghost = void 0, n && (U(this, "catalog-drag", { active: !1 }), this.suppressClick = !0, U(this, "catalog-drop", {
					value: t,
					clientX: e.clientX,
					clientY: e.clientY
				}), window.setTimeout(() => {
					this.suppressClick = !1;
				}, 0));
			},
			onCancel: () => {
				this.ghost = void 0, U(this, "catalog-drag", { active: !1 });
			}
		});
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
		this.searchText = uh(e);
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
      ${TE(e).map(([e, t]) => P`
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
      ${wE(t).map((e) => this.renderPrimitiveSection(e.id, e.entries))}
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
		let e = SE(this.widgets, this.searchText), t = SE([DE()], this.searchText), n = SE(this.primitives, this.searchText).map((e) => ({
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
q([R({ attribute: !1 })], OE.prototype, "widgets", void 0), q([R({ attribute: !1 })], OE.prototype, "widgetErrors", void 0), q([R({ attribute: !1 })], OE.prototype, "primitives", void 0), q([R({ type: Boolean })], OE.prototype, "collapsed", void 0), q([R({ type: Boolean })], OE.prototype, "widgetsOnly", void 0), q([z()], OE.prototype, "searchText", void 0), q([z()], OE.prototype, "foldedSections", void 0), q([z()], OE.prototype, "ghost", void 0), OE = q([L("ods-library")], OE);
//#endregion
//#region src/ods-new-dashboard-dialog.ts
var kE = () => {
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
}, AE = class extends I {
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
		(!n || !nm(n, t)) && (this.showsAdvanced = !1), vm(t) && (this.showsAdvanced = !0);
	}
	formChanged(e) {
		U(this, "new-dashboard-change", { value: e.detail.value });
	}
	modeChosen(e) {
		let t = kE().find(({ value: t }) => t === e.detail.value);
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
		return t ? gm(e.display) && Tv(t, e) : ym(e);
	}
	renderModes() {
		let e = A.basic;
		return P`
      <span class="form-label">${e.modeTitle}</span>
      <ods-choice-tiles
        .tiles=${kE()}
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
        .data=${lm(this.dashboard)}
        .schema=${e}
        .computeLabel=${Wm}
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
          .data=${lm(this.dashboard)}
          .schema=${Bm(!this.starter)}
          .computeLabel=${Wm}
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
        ${A.starters.nameHint(Ov(e, t, this.dashboards))}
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
		let r = vm(t) ? _m(t) : "";
		return P`
      ${this.renderForm(zm(e))}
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
q([R({ attribute: !1 })], AE.prototype, "hass", void 0), q([R({ attribute: !1 })], AE.prototype, "dashboard", void 0), q([R({ attribute: !1 })], AE.prototype, "dashboards", void 0), q([R({ attribute: !1 })], AE.prototype, "devices", void 0), q([R({ attribute: !1 })], AE.prototype, "starter", void 0), q([R({ type: Boolean })], AE.prototype, "saving", void 0), AE = q([L("ods-new-dashboard-dialog")], AE);
//#endregion
//#region src/ods-app.ts
var jE = (e, t) => d(e.items, t).map((e) => e.id), ME = "opendisplay_studio.clipboard", NE = 228, PE = 36, FE = 9, IE = 8, LE = () => {
	try {
		let e = window.localStorage.getItem(ME), t = e ? JSON.parse(e) : void 0;
		return RE(t) ? t : void 0;
	} catch {
		return;
	}
}, RE = (e) => typeof e == "object" && !!e && "items" in e && Array.isArray(e.items), zE = (e) => {
	try {
		window.localStorage.setItem(ME, JSON.stringify(e));
	} catch {}
}, BE = 300, VE = "debug_grid", HE = (e, t) => k_(l_(e).indexOf(t ?? "")), UE = (e, t) => e === "left" ? {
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
}, WE = ["current", "widgets"], GE = 220, $ = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.view = "dashboards", this.closedWarnings = [], this.itemsReplaced = !1, this.widgets = [], this.widgetErrors = [], this.notice = "", this.sending = !1, this.applyingYaml = !1, this.yamlRound = 0, this.importRound = 0, this.primitives = [], this.selection = [], this.enteredGroupId = "", this.shortcutsOpen = !1, this.renameRequestId = "", this.clipboard = LE(), this.loading = !0, this.saving = !1, this.saveAgain = !1, this.dirty = !1, this.conflictError = "", this.error = "", this.draggingCatalog = !1, this.undoCount = 0, this.redoCount = 0, this.pendingDeleteIds = [], this.refusal = "", this.layoutRound = 0, this.restoreRound = 0, this.leftCollapsed = !1, this.rightCollapsed = !1, this.inspectorWidth = 350, this.snapEnabled = !0, this.alignTo = "selection", this.viewport = sd, this.focusSource = new ay(this), this.newDashboardOpen = !1, this.newDashboard = sm("en"), this.openingRound = 0, this.displayDevices = [], this.unavailableDisplays = [], this.guideNews = [], this.devicesAsked = 0, this.devicesShown = 0, this.versionsOf = "", this.versionsNotice = "", this.versionsLostOf = /* @__PURE__ */ new Map(), this.versionsError = "", this.dashboardLanguages = [], this.basicStep = "layout", this.selectedRegionId = "", this.moveMessage = "", this.previewRequest = 0, this.layoutRequest = 0, this.layoutArea = "", this.layoutKey = "", this.bootstrapStarted = !1, this.history = new gb(), this.widgetVersions = new vx(), this.pictures = new Nv((e, t) => this.askForPicture(e, t), () => this.requestUpdate()), this.deliveries = new ny(() => this.requestUpdate()), this.guide = new mb({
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
		}), this.undo = () => {
			this.current && this.restore(this.history.undo(this.current));
		}, this.redo = () => {
			this.current && this.restore(this.history.redo(this.current));
		}, this.commandActions = {
			undo: () => this.undo(),
			redo: () => this.redo(),
			requestDelete: (e) => {
				this.pendingDeleteIds = e;
			},
			toggleFlag: (e, t) => this.mutate((n) => {
				for (let r of e) Hc(n, r, t);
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
			if (e.defaultPrevented || this.settingsDialog || dh(e) || ph(e) || _h(e, this.focusSource.isPointer) || this.view === "dashboards" || this.view === "settings") return;
			let t = Mp(e, this.commandContext());
			!t || this.view !== "design" && !t.anywhere || (e.preventDefault(), !(e.repeat && t.ignoresRepeat?.(this.commandContext())) && this.runCommand(t.id));
		}, this.measured = (e) => this.preview?.itemBounds[e.id], this.onBeforeUnload = (e) => {
			e.preventDefault();
		};
	}
	static {
		this.styles = [
			W,
			G,
			Yb,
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
		this.ensureBootstrap(), Kl(customElements, (e) => document.createElement(e));
	}
	willUpdate(e) {
		e.has("hass") && this.hass && ru(this.hass.language), [...e.keys()].some((e) => WE.includes(e)) && this.convertWidgets(), this.pictures.update(this.dashboards), this.followDeliveries();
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
				let t = await Cg(e);
				this.dashboards = t.dashboards, this.brokenDashboards = t.brokenDashboards, this.useWidgets(t.widgets), this.widgetErrors = t.widgetErrors, this.primitives = t.primitives, i_(t.fonts), this.layoutLimits = t.layoutLimits, this.dashboardLanguages = t.dashboardLanguages, this.current = void 0, this.preview = void 0, this.show("dashboards"), this.clearHistory(), this.newDashboard = this.dashboardFromProfileSettings(), this.offerGuide();
			} catch (e) {
				this.error = H(e, A.app.loadFailed);
			} finally {
				this.loading = !1;
			}
		}
	}
	async askForPicture(e, t) {
		return this.hass ? Fg(this.hass, e, t) : {
			picture: null,
			display: null,
			isCurrent: !1
		};
	}
	dashboardFromProfileSettings() {
		return sm(this.language, "custom", am(this.hass?.locale));
	}
	async openNewDashboard(e) {
		if (!await this.readyToOpen()) return;
		this.newDashboard = this.dashboardFromProfileSettings(), this.newDashboardLayout = void 0, this.newStarter = void 0, this.clearErrors(), this.newDashboardOpen = !0;
		let { display: t } = this.newDashboard;
		this.newDashboard.display = e ?? nh(t, this.displayDevices);
	}
	offerGuide() {
		this.dashboards.length + this.brokenDashboards.length === 0 && !fb() && this.openGuide();
	}
	async openGuide(e) {
		await this.readyToOpen() && (this.closeNewDashboard(), this.clearErrors(), this.guideNews = this.guideNews.filter((e) => !e.isUntilGuideOpens), this.guide.open(e));
	}
	closeGuide() {
		this.guide.close();
	}
	async keepFocus() {
		await this.updateComplete, Th() === document.body && this.gallery?.focus();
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
			({devices: t, unavailable: n, uploadSettings: r} = await Bg(this.hass));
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
			let { report: t, entities: r } = await Yg(this.hass, e.file);
			if (!n()) return;
			this.importing = {
				into: "starter",
				starter: e,
				report: t,
				entities: r
			};
		} catch (e) {
			n() && (this.error = jv(e));
		} finally {
			this.sourcesAsked === t && (this.sourcesAsked = void 0);
		}
	}
	beginsWith(e) {
		return this.newDashboardOpen && this.newStarter?.id === e.id && Tv(e, this.newDashboard);
	}
	async createFromStarter(e, t) {
		if (!(!this.hass || this.saving)) {
			this.saving = !0, this.error = "";
			try {
				let n = await Av(this.hass, e, t, this.newDashboard, this.dashboards);
				if (!this.beginsWith(e)) {
					this.importing = void 0;
					return;
				}
				await this.createAndEdit(n);
			} catch (e) {
				this.error = jv(e);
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
				let e = await this.addNew(Cv(this.newDashboard));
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
				let { dashboard: i, versionLost: a } = await kg(n, {
					...r,
					updatedAt: e
				}, t);
				a && this.noteLostVersion(i), this.renewOpenDraft(i), this.showLists(Wb(this.lists, i)), this.takeSaved(i), this.closeConflict();
			} catch (e) {
				await this.failToStore(n, r.id, e);
			} finally {
				this.beingSaved = void 0, this.saving = !1;
			}
		}
	}
	renewOpenDraft(e) {
		let t = this.dashboards.find(({ id: t }) => t === e.id), n = this.dashboardDraft;
		!t || n?.id !== e.id || (this.dashboardDraft = Jb(n, t, e));
	}
	takeSaved(e) {
		let { current: t } = this;
		if (t?.id === e.id) {
			if (t === this.beingSaved) {
				this.current = structuredClone(e), this.dirty = !1;
				return;
			}
			this.current = Kb(t, e);
		}
	}
	async failToStore(e, t, n) {
		let r = this.conflict !== void 0, i = n;
		try {
			let i = await Bb(e, t, n);
			if (i) {
				let e = r && i.kind !== "deleted";
				this.conflict = i, this.conflictError = e ? A.conflict.changedAgain : "";
				return;
			}
		} catch (e) {
			i = e;
		}
		let a = Vb(i, A.app.saveFailed);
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
		this.closeConflict(), this.showLists(Wb(this.lists, e)), this.loadDashboard(e), this.view !== "code" && this.show("design");
	}
	async saveAsCopy(e) {
		let { hass: t, current: n } = this;
		if (!t || !n) return;
		let r = Gb(this.lists, n.id, e), i = wm(n, [...r.dashboards, ...r.brokenDashboards], this.language);
		this.dropSettings(), this.saving = !0, this.conflictError = "";
		try {
			let e = await Dg(t, Tm(n, i));
			this.showLists(Wb(r, e)), this.current = structuredClone(e), this.dirty = !1, this.clearHistory(), this.closeConflict(), this.showNotice(A.conflict.savedAsCopy(e.name));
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
				let t = await Kg(this.hass, this.current);
				this.download(this.current.name, t, e.detail.format);
			} catch (e) {
				this.error = H(e, A.app.exportFailed);
			}
		}
	}
	download(e, t, n) {
		let { text: r, type: i } = ug(t, n);
		xh(lg(e, n), r, i);
	}
	failInGallery(e, t, n) {
		let r = Wh(t) === "not_found" ? A.app.dashboardChanged : H(t, n);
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
			let e = await qg(this.hass, t);
			this.download(n, e, "json");
		} catch (e) {
			this.failInGallery(t, e, A.app.exportFailed);
		}
	}
	async importNewDashboard() {
		if (!this.hass || this.saving) return;
		let e = this.importRound, t = await Sh(ig);
		if (!(!t || this.saving || e !== this.importRound)) {
			this.importRound += 1, this.saving = !0, this.clearErrors();
			try {
				let e = await xg(t), { design: n, report: r, entities: i } = await Yg(this.hass, e);
				Rb(r) || sy(i) ? this.importing = {
					into: "new",
					file: e,
					report: r,
					entities: i
				} : await this.createImported(n);
			} catch (e) {
				this.galleryFailure = { message: Sg(e) };
			} finally {
				this.saving = !1;
			}
		}
	}
	async createImported(e) {
		await this.createAndEdit(Om(e, this.dashboards, this.language));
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
			return await Dg(e, t);
		} catch (e) {
			if (!Kh(e)) throw e;
		}
		try {
			this.showLists(await Cg(e)), this.gallery?.clearSearch();
		} catch {
			throw new qh(!0);
		}
		throw new qh(!1);
	}
	async confirmNewImport(e, t) {
		if (!(!this.hass || this.saving)) {
			this.saving = !0, this.clearErrors();
			try {
				let { design: n } = await Yg(this.hass, e, t);
				await this.createImported(n);
			} catch (e) {
				if (Jh(e)) {
					this.error = A.app.saveUnconfirmed;
					return;
				}
				this.galleryFailure = { message: Sg(e) };
			} finally {
				this.saving = !1;
			}
			this.importing = void 0;
		}
	}
	async chooseImport() {
		let e = this.current;
		if (!this.hass || !e) return;
		let t = this.importRound, n = () => t === this.importRound && this.isBeingEdited(e.id), r = await Sh(ig), { current: i } = this;
		if (!(!r || !i || !n())) {
			this.clearErrors();
			try {
				let e = await xg(r), t = await Jg(this.hass, e, i);
				n() && (this.importing = {
					into: "open",
					file: e,
					plan: t
				});
			} catch (e) {
				n() && (this.error = Sg(e));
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
			let { content: a } = await Jg(n, e.file, r, t);
			if (!i()) return;
			this.leaveCurrentItems(), this.mutate((e) => Object.assign(e, a)), this.showNotice(A.app.imported(a.items.length));
		} catch (e) {
			if (!i()) return;
			this.error = Sg(e);
		}
		this.importing = void 0;
	}
	async sendToDevice() {
		let { hass: e, current: t } = this;
		if (!e || !t) return;
		let n = !this.dirty && t.status === "ready";
		this.sending = !0, this.sent = void 0, this.error = "";
		let r = this.deliveries.beginSend();
		try {
			let i = await Hg(e, t);
			r.answer(i), r.isWanted() && !i.isReplaced && (this.sent = {
				dashboard: t,
				isSavedReady: n
			});
		} catch (e) {
			if (!r.isWanted()) return;
			this.error = H(e, A.app.sendFailed);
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
		this.leaveCurrentItems(), this.current = structuredClone(e), this.basicStep = Q_(e).length > 0 ? "widgets" : "layout", this.dirty = !1, this.clearHistory(), this.viewedDisplay = void 0, this.checkDisplay(), this.composePreview();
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
				let i = await Ig(t, n, e.updatedAt);
				this.showLists(Wb(this.lists, i)), r && this.loadDashboard(i);
				let a = Xm(e, this.language);
				this.versionsNotice = Em(n, i) ? A.versions.sameAlready(a) : A.versions.restored(a);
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
			let r = await Bb(e, t, n);
			if (r?.kind === "deleted") {
				this.closeVersions(), this.failInGallery(t, void 0, A.app.dashboardChanged);
				return;
			}
			if (r) {
				this.showLists(Gb(this.lists, t, r)), this.versionsError = A.versions.changedMeanwhile;
				return;
			}
		} catch (e) {
			r = e;
		}
		this.versionsError = Vb(r, A.versions.restoreFailed);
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
			let { dashboard: t, versionLost: i } = await kg(n, e);
			return i && this.noteLostVersion(t), this.showLists(Wb(this.lists, t)), this.takeSettings(r ?? t, t), t;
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
		this.preview = void 0, r && this.history.update((n) => qb(n, e, t)), this.dirty ? r && (this.current = qb(n, e, t)) : (this.current = structuredClone(t), r || this.clearHistory(), this.keepExistingSelection(t));
	}
	async failToUpdate(e, t, n, r) {
		let i;
		try {
			i = await Bb(e, t.id, n);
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
		if (this.showLists(Gb(this.lists, t.id, i)), i.kind === "broken") {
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
		let r = Cm(e, this.dashboards, this.language);
		try {
			let n = await t(this.hass, Tm(e, r));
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
			await Lg(this.hass, e), this.dashboards = this.dashboards.filter((t) => t.id !== e), this.brokenDashboards = this.brokenDashboards.filter((t) => t.id !== e), this.current?.id === e && (this.current = void 0, this.clearSelection(), this.preview = void 0, this.dirty = !1, this.clearHistory()), this.closeAction();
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
		if (n && r && Dm(n.composedFrom, t)) return n;
		try {
			return await Rg(e, t);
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
			let e = () => this.settingsDialog === o && this.isBeingEdited(i.id), a = await Ib(r, t, {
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
		return ch(e.display, this.displayDevices) ? P`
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
		e(i), Ce(i.items), JSON.stringify(i) !== JSON.stringify(r) && (n && this.recordHistory(r), this.current = i, this.layoutRound += 1, this.refusal = "", this.dirty = !0, t && this.schedulePreview());
	}
	changeDocument(e) {
		let t = this.current;
		this.mutate(e, !1);
		let { current: n } = this;
		!t || !n || n === t || (this.keepExistingSelection(n), nm(t.display, n.display) ? this.composePreview() : this.showNewCanvas());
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
		this.current = Kb(e, this.current), this.layoutRound += 1, this.restoreRound += 1, this.refusal = "", this.dropPassedNote(this.current), this.dirty = !0, this.keepExistingSelection(e), this.syncHistory(), nm(t, e.display) ? this.schedulePreview() : this.showNewCanvas();
	}
	dropPassedNote({ items: e }) {
		this.layoutNote?.isCurrent(e) || (this.layoutNote = void 0);
	}
	get policy() {
		let { current: e, preview: t } = this;
		if (!e) return Me([]);
		if (e !== this.policyCache?.dashboard || t !== this.policyCache.preview) {
			let n = Me(e.items, t?.itemBounds, () => t !== void 0 && Dm(t.composedFrom, e));
			this.policyCache = {
				dashboard: e,
				preview: t,
				policy: n
			};
		}
		return this.policyCache.policy;
	}
	containerUnder(e, t = []) {
		return oe(this.current?.items ?? [], e.x, e.y, t, this.enteredGroupId || void 0, this.measured)?.id;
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
			canGroup: r ? cu(r, a) : !1,
			canUngroup: r && o ? lu(r, o.id) : !1,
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
		let n = kp(e), r = this.commandContext(t);
		n.isEnabled(r) && n.run(r, this.commandActions);
	}
	onCommand(e) {
		let { id: t, itemId: n } = e.detail, r = n ? c(this.current?.items ?? [], n) : void 0;
		this.runCommand(t, r);
	}
	copy(e) {
		let t = this.current;
		t && (this.clipboard = Tu(t, e), zE(this.clipboard));
	}
	cut(e) {
		this.copy(e), this.mutate((t) => {
			for (let n of e) Uc(t, n);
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
		let n = this.current, r = this.clipboard ?? LE();
		if (!n || !r) return;
		let i = t ?? Ou(n, this.selection);
		if (this.isRefused(r.items, i.parentId)) return;
		let { parentId: a } = i, o = a ? c(n.items, a) : void 0, s = A.structure;
		this.askAboutSettings({
			heading: s.pasteTitle,
			body: s.pasteBody,
			confirmLabel: A.commands.paste,
			discarded: Ll(r.items, o),
			failure: s.pasteFailed,
			asked: this.askAboutPaste(n),
			goOn: () => this.pasteAt(n, r, i, e)
		});
	}
	pasteAt(e, t, n, r) {
		if (this.widgetVersions.outdated([t]).length > 0 || ju(e, t, n)) {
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
			o = s && r(s) ? Pu(a, e, t, this.primitives) : Nu(a, e, t, n, this.primitives, i);
		}), a.dashboard = this.current, a.round = this.layoutRound, o.length > 0 && this.setSelection(o), o;
	}
	isRefused(e, t, n = !1) {
		return !this.current || this.refuse(xl(this.current, e, t, this.primitives), n);
	}
	refuse(e, t = !1) {
		return this.refusal = e ? Cl(e, t) : "", e !== void 0;
	}
	async placesOf(e, t, n) {
		try {
			return await kl(t, n, () => this.pictureOf(e, t), (n) => jg(e, t, n));
		} catch {
			return;
		}
	}
	async pasteLater(e, t, n, r) {
		let { openingRound: i, widgetVersions: a } = this, { restoreRound: o } = this, s = this.askAboutPaste(e), c = ju(e, t, n), l = a.outdated([t]);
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
		if (!ju(r, e, t)) return {
			data: e,
			changed: /* @__PURE__ */ new Set()
		};
		let { source: i } = e, a = e.items.map(({ id: e }) => e), [o, s] = await Promise.all([i && this.placesOf(n, i, a), t.parentId ? this.placesOf(n, r, []) : void 0]);
		if (!(i && !o || t.parentId && !s)) return {
			data: o ? Eu(e, o) : e,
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
			n = Fu(t, e, this.primitives);
		}), n.length > 0 && this.setSelection(n);
	}
	arrange(e, t) {
		if (t === "up" || t === "down") {
			this.step(e, t);
			return;
		}
		this.mutate((n) => {
			t === "front" && ue(n, e), t === "back" && de(n, e);
		});
	}
	step(e, t) {
		this.mutateInBurst(`step ${e}`, (n) => pe(n, e, t));
		let n = this.current?.items ?? [], r = e.at(-1) ?? "", i = me(n, r), a = c(n, r)?.name;
		if (!i || a === void 0) return;
		let { place: o, count: s } = i;
		this.moveMessage = A.structure.position(a, o, s);
	}
	get arrangeOptions() {
		return {
			target: this.alignTo,
			measure: this.measured,
			movable: (e) => nd(e, this.primitives).position.length === 0
		};
	}
	applyArrangement(e) {
		e.length !== 0 && this.mutate((t) => lp(t, e));
	}
	align(e, t) {
		this.current && this.applyArrangement(op(this.current, e, t, this.arrangeOptions));
	}
	distribute(e, t) {
		this.current && this.applyArrangement(cp(this.current, e, t, this.arrangeOptions));
	}
	onAlignTargetChange(e) {
		this.alignTo = e.detail.target;
	}
	mutateInBurst(e, t) {
		let { burst: n, current: r } = this, i = n?.name === e && n.left === r && Date.now() - n.at <= BE;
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
		let { dx: i, dy: a } = UE(t, n ? r.display.snapSize : 1);
		this.mutateInBurst(`nudge ${e}`, (t) => {
			Iu(t, e, i, a, an(t), (e) => nd(e, this.primitives).position.length === 0);
		});
	}
	zoom(e) {
		if (e === "reset") {
			this.canvas?.resetView();
			return;
		}
		this.viewport = ud(this.viewport, e === "in" ? 1 : -1);
	}
	closeMenu() {
		this.menu = void 0;
	}
	menuLayout(e) {
		return e === "empty" ? Rp : e === "tree" ? Lp : Ip;
	}
	onContextMenu(e) {
		let { source: t, itemId: n, clientX: r, clientY: i, point: a } = e.detail, o = this.current;
		if (!o) return;
		n && !this.selection.includes(n) && this.selectItem(n), !n && t === "empty" && this.clearSelection();
		let s = n ? c(o.items, n) : void 0, l = s ? this.targetsForMenu(s) : [], u = this.commandContext(s, l), d = zp(this.menuLayout(t), u, yh());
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
		let r = this.getBoundingClientRect(), i = n.length * PE + n.filter((e) => e.separatorBefore).length * FE + 16, a = e - r.left, o = t - r.top;
		return {
			x: a + NE + IE > r.width ? Math.max(IE, a - NE) : a,
			y: o + i + IE > r.height ? Math.max(IE, r.height - i - IE) : o
		};
	}
	onMenuSelect(e) {
		let t = this.menu;
		if (this.closeMenu(), !t || !this.current) return;
		let n = t.itemId ? c(this.current.items, t.itemId) : void 0;
		if (!Op(e.detail.id)) return;
		let r = kp(e.detail.id), i = this.commandContext(n, n ? this.targetsForMenu(n) : []);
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
		this.previewTimer && window.clearTimeout(this.previewTimer), this.previewTimer = window.setTimeout(() => void this.composePreview(), GE);
	}
	refreshOnStateChange(e) {
		let t = this.preview?.dependencies;
		!t || !Ed(t, e?.states, this.hass?.states) || (this.stateTimer && window.clearTimeout(this.stateTimer), this.stateTimer = window.setTimeout(() => void this.composePreview(), 500));
	}
	scheduleClockRefresh() {
		this.clockTimer && window.clearTimeout(this.clockTimer), this.preview?.dependencies.usesTime && (this.clockTimer = window.setTimeout(() => void this.composePreview(), Cd));
	}
	async composePreview() {
		if (!this.hass || !this.current) return;
		this.error = "";
		let e = ++this.previewRequest, t = structuredClone(this.current);
		try {
			let n = await Rg(this.hass, t);
			e === this.previewRequest && (this.keepClosedWarnings(t.id, n.warnings), this.preview = {
				...n,
				composedFrom: t
			}, this.scheduleClockRefresh());
		} catch (e) {
			this.error = H(e, A.app.previewFailed);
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
		return !n || [t, ...jE(e, t)].includes(n) || jE(e, n).includes(t);
	}
	showNewCanvas() {
		this.preview = void 0, this.composePreview();
	}
	fitNewCanvas() {
		let { canvas: e, current: t, viewedDisplay: n } = this;
		!e || !t || n && nm(n, t.display) || (this.viewedDisplay = t.display, e.resetView(), requestAnimationFrame(() => this.canvas?.fitView()));
	}
	get appliedYaml() {
		let { current: e } = this;
		return e ? (this.yamlCache?.dashboard !== e && (this.yamlCache = {
			dashboard: e,
			text: ox(e)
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
			let a = await xg(sx(i.text)), { design: s, report: c } = await Yg(n, a, t, r.mode), l = t ? [] : await this.addressesToReview(n, r, c.webAddresses);
			if (!o()) return;
			l.length > 0 ? this.importing = {
				into: "yaml",
				report: fx(l),
				next: e
			} : (this.closeYaml(), cx(a, r, i.name) || this.takeYaml(s, i), e());
		} catch (e) {
			o() && (this.yamlProblem = mx(e));
		} finally {
			o() && (this.applyingYaml = !1);
		}
	}
	async addressesToReview(e, t, n) {
		if (n.length === 0) return [];
		try {
			let { report: r } = await Yg(e, ax(t));
			return dx(n, r.webAddresses);
		} catch {
			return n;
		}
	}
	takeYaml(e, t) {
		let n = this.current?.display;
		this.changeDocument((n) => ux(n, e, t.name)), n?.deviceId && !this.current?.display.deviceId && this.showNotice(A.yaml.displayUnlinked);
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
	createFromCatalog(e, t, n, r) {
		let [i, a] = e.split(":");
		if (!a) return;
		if (i === "container") return ou(r, t, n);
		if (i === "widget") {
			let e = this.widgets.find((e) => e.id === a);
			return e ? Zc(e, t, n, r) : void 0;
		}
		if (a === VE && this.selectExistingGrid(r)) return;
		let o = Qc(this.primitives, a, t, n, r);
		return o || (this.error = A.app.unsupportedPrimitive(a)), o;
	}
	selectExistingGrid(e) {
		let t = l(e.items).find((e) => e.kind === "primitive" && e.primitive.type === VE);
		return t ? (this.selectItem(t.id), !0) : !1;
	}
	addAt(e, t, n, r) {
		let i = this.current;
		if (!i || !this.policy.allows("drop", [], r)) return;
		let a = this.createFromCatalog(e, t, n, i);
		a && (this.mutate((e) => pu(e, a, r)), this.selectItem(a.id), this.composePreview());
	}
	addFromCatalog(e) {
		if (!this.current) return;
		if (this.isBasic) {
			this.addToRegion(e, this.selectedRegionId);
			return;
		}
		let { x: t, y: n } = $c(this.current, this.snapEnabled), { parentId: i, afterId: a } = Ou(this.current, this.selection), o = c(this.current.items, i ?? ""), s = e === `primitive:${VE}`;
		if (o && r(o) && !s) {
			let r = this.createFromCatalog(e, t, n, this.current);
			r && this.addToLayout(r, o.id, a);
			return;
		}
		this.addAt(e, t, n);
	}
	addToLayout(e, t, n) {
		if (this.isRefused([e], t, !0)) return;
		let r = Tl(e, this.widgets);
		this.mutate((e) => {
			let i = n ? s(e.items, n) : void 0, a = i && i.index + 1;
			wl(e, [r], t, a, this.primitives);
		}), this.selectItem(e.id), this.composePreview();
	}
	dropFromCatalog(e, t, n) {
		let r = this.current, i = this.canvas?.displayPointAt(t, n);
		if (!r || !i) return;
		if (this.isBasic) {
			this.addToRegion(e, this.regionAtPoint(i));
			return;
		}
		let a = an(r), o = S(on(i.x, r, this.snapEnabled), a.x, a.x + a.width - 1), s = S(on(i.y, r, this.snapEnabled), a.y, a.y + a.height - 1);
		this.addAt(e, o, s, this.containerUnder({
			x: o,
			y: s
		}));
	}
	get isBasic() {
		return this.current?.mode === "basic";
	}
	regionAtPoint(e) {
		return this.layoutFrames ? X_(this.layoutFrames, e) ?? "" : "";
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
			let n = await wg(this.hass, e.display, t);
			o === this.layoutRequest && (this.layoutFrames = n);
		} catch (e) {
			if (o !== this.layoutRequest) return;
			this.layoutFrames = void 0, this.layoutKey = "", this.layoutFailedFor = this.current, this.error = H(e, A.app.previewFailed);
		}
	}
	addToRegion(e, t) {
		let n = this.current, r = n?.layout, [i, a] = e.split(":"), o = this.widgets.find((e) => e.id === a);
		if (!n || !r || i !== "widget" || !o) return;
		let s = tv(n, r, t);
		if (!s) {
			this.showNotice(A.basic.noEmptyRegion);
			return;
		}
		let c = this.layoutFrames?.regions.find(({ id: e }) => e === s);
		this.mutate((e) => nv(e, o, s, c)), this.selectRegion(s), this.composePreview();
	}
	selectRegion(e) {
		let t = this.current && $_(this.current, e);
		this.setSelection(t ? [t.id] : []), this.selectedRegionId = e, this.moveMessage = "";
	}
	onRegionMove(e) {
		this.moveToRegion(e.detail.itemId, e.detail.regionId);
	}
	moveToNeighbour(e, t, n) {
		let r = (this.current && Q_(this.current).find(({ id: t }) => t === e))?.region, i = r && T_(t, r, n);
		i && this.moveToRegion(e, i);
	}
	moveToRegion(e, t) {
		let n = this.current;
		n?.layout && (this.mutate((n) => rv(n, e, t)), this.current !== n && (this.selectRegion(t), this.moveMessage = this.describeMove(n, e, t), this.composePreview()));
	}
	describeMove(e, t, n) {
		let r = Q_(e).find(({ id: e }) => e === t);
		if (!e.layout || !r) return "";
		let i = HE(e.layout, n), a = $_(e, n);
		if (!a) return A.basic.movedTo(r.name, i);
		let o = HE(e.layout, r.region);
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
		!this.current || !n || (t ? this.selectRegion(F_(n, t)?.id ?? "") : this.keepExistingSelection(this.current), this.composePreview());
	}
	confirmLayoutChange() {
		let e = this.pendingLayout;
		this.pendingLayout = void 0, e && this.applyLayoutChange(e);
	}
	cancelLayoutChange() {
		this.pendingLayout = void 0;
	}
	keepSelectedRegion(e) {
		let t = Q_(e).find((e) => e.id === this.selectedItemId)?.region ?? this.selectedRegionId, { layout: n } = e, r = n && l_(n).includes(t);
		this.selectRegion(r ? t : "");
	}
	onRegionsMerge(e) {
		let { rectangle: t } = e.detail;
		this.changeLayout({
			change: (e) => ov(e, t),
			selectAt: t
		});
	}
	onRegionBreakUp(e) {
		let { regionId: t } = e.detail, n = this.current?.layout;
		this.changeLayout({
			change: (e) => sv(e, t),
			selectAt: n && f_(n, t)
		});
	}
	onGridChange(e) {
		let { columns: t, rows: n, gap: r } = e.detail;
		this.changeLayout({ change: (e) => {
			let i = e.layout;
			return i ? (r !== void 0 && uv(e, r), cv(e, {
				columns: t ?? i.columns,
				rows: n ?? i.rows
			})) : [];
		} });
	}
	onReadyMadePick(e) {
		let { layout: t } = e.detail, n = this.current?.layout;
		!n || yv(n) === t || this.changeLayout({ change: (e) => lv(e, t) });
	}
	groupSelection(e) {
		let t;
		this.mutate((n) => {
			t = uu(n, e, this.measured);
		}), t && this.selectItem(t);
	}
	ungroup(e) {
		let t = [];
		this.mutate((n) => {
			t = du(n, e);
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
			for (let n of e) Uc(t, n);
		}), this.setSelection(this.selection.filter((t) => !e.includes(t))));
	}
	onDashboardOpen(e) {
		this.openDashboard(e.detail.dashboard);
	}
	onDashboardMenuAction(e) {
		let { dashboard: t, action: n } = e.detail;
		if (n === "duplicate") {
			this.copyDashboard(t, Dg, A.app.duplicateFailed);
			return;
		}
		if (n === "copy-as-advanced") {
			this.copyDashboard(t, Og, A.app.copyAsAdvancedFailed);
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
		this.newDashboard = fm(this.newDashboard, e.detail.value);
	}
	onNewDashboardMode(e) {
		let t = this.layoutLimits?.defaultGap ?? 8;
		this.newDashboardLayout = this.newDashboard.layout ?? this.newDashboardLayout, this.newDashboard = Z_(this.newDashboard, e.detail.mode, t, this.newDashboardLayout);
	}
	onNewDashboardLayout(e) {
		let t = structuredClone(this.newDashboard);
		lv(t, e.detail.layout), this.newDashboard = t;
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
		this.mutate((e) => Gc(e, t, n));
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
		this.draggingCatalog = e.detail.active;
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
		this.policy.allows("drag", t.map((e) => e.id)) && (this.dirtyBeforeGesture ??= this.dirty, this.mutate((e) => {
			for (let n of t) se(e, n);
		}, !1, !1));
	}
	onGestureCancel(e) {
		this.restoreGesture(e.detail.before);
	}
	restoreGesture(e) {
		this.current && (this.dirty = this.dirtyBeforeGesture ?? this.dirty, this.dirtyBeforeGesture = void 0, e.updatedAt !== this.current.updatedAt && (this.dirty = !0), this.current = Kb(e, this.current), this.schedulePreview());
	}
	onItemTransformEnd(e) {
		let { before: t, drop: n } = e.detail;
		if (!(!this.current || this.dirtyBeforeGesture === void 0)) {
			if (n) {
				let { itemId: e } = n, r = this.containerUnder(n, [e]);
				if (!this.policy.allows("drop", [e], r)) {
					this.restoreGesture(t);
					return;
				}
				r !== s(this.current.items, e)?.parent?.id && this.mutate((t) => mu(t, e, r), !1, !1);
			}
			this.dirtyBeforeGesture = void 0, this.recordHistory(t), this.schedulePreview();
		}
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
		let { current: t } = this, n = e.detail;
		if (!t || !this.policy.allows("structure", [n.itemId]) || this.refuse(Il(t, n, this.primitives))) return;
		this.layoutRound += 1;
		let r = A.structure;
		this.askAboutSettings({
			heading: r.moveTitle(c(t.items, n.itemId)?.name ?? ""),
			body: r.moveBody,
			confirmLabel: r.move,
			discarded: Rl(t.items, n),
			failure: r.moveFailed,
			asked: {
				dashboard: t,
				round: this.layoutRound
			},
			goOn: () => this.applyMove(n)
		});
	}
	askAboutSettings(e) {
		e.discarded.length > 0 ? this.pendingSettings = e : e.goOn();
	}
	applyMove(e) {
		let { hass: t, current: n } = this;
		if (!(!t || !n)) {
			if (zl(n.items, e)) {
				this.moveToPlace(t, n, e);
				return;
			}
			this.mutate((t) => Ul(t, e, this.primitives));
		}
	}
	async moveToPlace(e, t, n) {
		let { itemId: r } = n, i = this.layoutRound, a = await this.placesOf(e, t, [r]);
		if (!this.isStillAsked(t, i)) return;
		if (!a) {
			this.refusal = A.structure.moveFailed;
			return;
		}
		let o = (e) => Ul(e, n, this.primitives, a), s = c(t.items, r), l = a.freed.some(({ changed: e }) => e.includes(r));
		s && l ? this.setContainerLayout(o, {
			names: [s.name],
			isCurrent: (e) => c(e, r) !== void 0 && !Dl(e, r)
		}) : this.mutate(o);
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
		let n = t.kind === "primitive" ? Jo(t, this.primitives, "appearance") : [];
		return e.every((e) => e === "visible" || this.policy.allows(Ae(e), this.selection) || n.some((t) => t.key === e));
	}
	onItemNumberChange(e) {
		let { key: t, value: n } = e.detail;
		this.policy.allows(Ae(t), this.selection) && this.mutate((e) => Rc(e, this.selectedItemId, t, n, this.primitives));
	}
	onLayoutRuleChange(e) {
		let { key: t, value: n } = e.detail;
		this.policy.allows(je(t), this.selection) && this.mutate((e) => tl(e, this.selectedItemId, t, n));
	}
	onLayoutChoose(e) {
		let n = this.selectedItem;
		if (!n || !t(n)) return;
		this.layoutRound += 1;
		let { choice: r } = e.detail, i = {
			itemId: n.id,
			choice: r
		};
		ks(n, r).discarded.length > 0 ? this.pendingLayoutChoice = i : this.applyLayoutChoice(i);
	}
	applyLayoutChoice({ itemId: e, choice: t }) {
		let { hass: n, current: i } = this;
		if (!n || !i || !this.policy.allows("rules", [e])) return;
		this.layoutRound += 1;
		let a = c(i.items, e);
		t === "absolute" ? this.freeContainer(n, i, e) : a && r(a) ? this.setContainerLayout((n) => rl(n, e, t, this.primitives)) : this.arrangeContainer(n, i, e, t);
	}
	setContainerLayout(e, t) {
		this.mutate(e), this.layoutNote = t;
	}
	dropLayoutChange() {
		this.layoutRound += 1, this.layoutNote = void 0;
	}
	isStillAsked(e, t) {
		let n = this.widgetVersions.convert(e);
		return t === this.layoutRound && this.isBeingEdited(e.id) && !this.yamlDraft && this.current !== void 0 && Dm(n, this.current);
	}
	async arrangeContainer(e, t, n, r) {
		this.error = "";
		let i = this.layoutRound, a = await this.pictureOf(e, t);
		if (this.isStillAsked(t, i)) {
			if (!a) {
				this.error = A.layoutRules.changeFailed;
				return;
			}
			this.setContainerLayout((e) => rl(e, n, r, this.primitives, a.itemBounds));
		}
	}
	async freeContainer(e, t, n) {
		this.error = "";
		let i = this.layoutRound;
		try {
			let a = await jg(e, t, n);
			if (!this.isStillAsked(t, i)) return;
			let o = l(t.items).filter(({ id: e }) => a.changed.includes(e)).map(({ name: e }) => e);
			this.setContainerLayout((e) => il(e, a.container), o.length > 0 ? {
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
		this.mutate((e) => ol(e, this.selectedItemId, t, n));
	}
	onDisplayNumberChange(e) {
		let { key: t, value: n } = e.detail;
		this.mutate((e) => Bc(e, t, n));
	}
	onDisplayBackgroundChange(e) {
		this.mutate((t) => Vc(t, e.detail.color));
	}
	onWidgetOptionsChange(e) {
		let t = this.selectedItem;
		if (t?.kind !== "widget") return;
		let n = this.widgetVersions.definitionOf(t.widget);
		if (!n) return;
		let r = Cc(e.detail.value, n);
		this.mutate((e) => Kc(e, t.id, r));
	}
	onWidgetPicksChange(e) {
		let { sourceKey: t, picks: n } = e.detail;
		this.mutate((e) => qc(e, this.selectedItemId, t, n));
	}
	async reloadWidgets() {
		if (this.hass) try {
			let e = await Tg(this.hass);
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
		let r = await n.ask(e, (e) => Eg(t, e));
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
		}, ty);
	}
	onContainerBackgroundChange(e) {
		let t = Cu(e.detail.value);
		this.mutate((e) => _u(e, this.selectedItemId, t));
	}
	onAlignInParent(e) {
		if (!this.policy.allows("align", this.selection)) return;
		let t = this.selectedItemId, n = this.preview?.itemBounds[t];
		this.mutate((r) => Sb(r, t, e.detail.place, n));
	}
	onPrimitiveFieldChange(e) {
		if (!this.canEditFields([e.detail.key])) return;
		let { key: t, value: n } = e.detail, r = this.selectedItemId, i = this.preview?.itemBounds[r];
		this.mutate((e) => Jc(e, r, t, n, i));
	}
	onPrimitiveFieldsReset(e) {
		if (!this.canEditFields(Object.keys(e.detail.values))) return;
		let { values: t } = e.detail;
		this.mutate((e) => Yc(e, this.selectedItemId, t));
	}
	onPrimitiveChange(e) {
		if (!this.canEditFields(Object.keys(e.detail.value))) return;
		let { value: t } = e.detail;
		this.mutate((e) => Xc(e, this.selectedItemId, t, this.primitives));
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
		let i = A.layoutRules, { discarded: a } = ks(r, e.choice);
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
		let n = HE(t, e.region);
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
        .dashboard=${Cv(this.newDashboard)}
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
        .dashboards=${this.dashboards}
        .broken=${this.brokenDashboards}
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
        .brokenDashboards=${this.brokenDashboards}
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
	closeUpdateOffer() {
		this.sent = void 0, this.focusPage();
	}
	renderUpdateOffer() {
		let { sent: e, current: t } = this;
		return !e || e.dashboard.id !== t?.id ? F : P`
      <ods-update-offer
        .hass=${this.hass}
        .sent=${e.dashboard}
        .dashboards=${this.dashboards}
        .canKeep=${e.isSavedReady && e.dashboard === t}
        @update-offer-close=${this.closeUpdateOffer}
      ></ods-update-offer>
    `;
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
		await this.updateComplete, this.gallery?.focus(), this.editor && Ch(this.editor);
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
		let r = n ? t.map(bb) : [];
		this.closedWarnings = this.closedWarnings.filter((e) => r.includes(e));
	}
	closeWarnings() {
		this.closedWarnings = (this.preview?.warnings ?? []).map(bb), this.focusPage();
	}
	renderNarrowWarning() {
		if (this.view !== "design") return F;
		let e = (this.preview?.warnings ?? []).filter((e) => !this.closedWarnings.includes(bb(e))), [t] = e;
		return t ? P`
      <div class="hint narrow-warning">
        <ha-alert
          alert-type="warning"
          dismissable
          @alert-dismissed-clicked=${this.closeWarnings}
        >
          <div class="hint-text" role="group" tabindex="0">
            ${e.length === 1 ? yb(t) : A.warnings.several(e.length)}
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
        ${this.renderUpdateOffer()}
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
q([R({ attribute: !1 })], $.prototype, "hass", void 0), q([z()], $.prototype, "dashboards", void 0), q([z()], $.prototype, "brokenDashboards", void 0), q([z()], $.prototype, "view", void 0), q([z()], $.prototype, "closedWarnings", void 0), q([z()], $.prototype, "widgets", void 0), q([z()], $.prototype, "widgetErrors", void 0), q([z()], $.prototype, "notice", void 0), q([z()], $.prototype, "sending", void 0), q([z()], $.prototype, "sent", void 0), q([z()], $.prototype, "importing", void 0), q([z()], $.prototype, "yamlDraft", void 0), q([z()], $.prototype, "yamlProblem", void 0), q([z()], $.prototype, "applyingYaml", void 0), q([z()], $.prototype, "leavingYaml", void 0), q([z()], $.prototype, "primitives", void 0), q([z()], $.prototype, "current", void 0), q([z()], $.prototype, "selection", void 0), q([z()], $.prototype, "enteredGroupId", void 0), q([z()], $.prototype, "menu", void 0), q([z()], $.prototype, "shortcutsOpen", void 0), q([z()], $.prototype, "renameRequestId", void 0), q([z()], $.prototype, "preview", void 0), q([z()], $.prototype, "loading", void 0), q([z()], $.prototype, "saving", void 0), q([z()], $.prototype, "dirty", void 0), q([z()], $.prototype, "conflict", void 0), q([z()], $.prototype, "conflictError", void 0), q([z()], $.prototype, "error", void 0), q([z()], $.prototype, "galleryFailure", void 0), q([z()], $.prototype, "draggingCatalog", void 0), q([z()], $.prototype, "undoCount", void 0), q([z()], $.prototype, "redoCount", void 0), q([z()], $.prototype, "pendingDeleteIds", void 0), q([z()], $.prototype, "pendingLayout", void 0), q([z()], $.prototype, "pendingLayoutChoice", void 0), q([z()], $.prototype, "pendingSettings", void 0), q([z()], $.prototype, "refusal", void 0), q([z()], $.prototype, "layoutNote", void 0), q([z()], $.prototype, "leftCollapsed", void 0), q([z()], $.prototype, "rightCollapsed", void 0), q([z()], $.prototype, "inspectorWidth", void 0), q([z()], $.prototype, "snapEnabled", void 0), q([z()], $.prototype, "alignTo", void 0), q([z()], $.prototype, "viewport", void 0), q([z()], $.prototype, "newDashboardOpen", void 0), q([z()], $.prototype, "newDashboard", void 0), q([z()], $.prototype, "newStarter", void 0), q([z()], $.prototype, "settingsDialog", void 0), q([z()], $.prototype, "displayDevices", void 0), q([z()], $.prototype, "unavailableDisplays", void 0), q([z()], $.prototype, "uploadSettings", void 0), q([z()], $.prototype, "guideNews", void 0), q([z()], $.prototype, "dashboardDialog", void 0), q([z()], $.prototype, "dashboardDraft", void 0), q([z()], $.prototype, "deleting", void 0), q([z()], $.prototype, "versionsOf", void 0), q([z()], $.prototype, "versionsNotice", void 0), q([z()], $.prototype, "versionsLostOf", void 0), q([z()], $.prototype, "versionsError", void 0), q([z()], $.prototype, "dashboardLanguages", void 0), q([z()], $.prototype, "layoutLimits", void 0), q([z()], $.prototype, "layoutFrames", void 0), q([z()], $.prototype, "basicStep", void 0), q([z()], $.prototype, "selectedRegionId", void 0), q([z()], $.prototype, "moveMessage", void 0), q([B("ods-canvas")], $.prototype, "canvas", void 0), q([B("ods-gallery")], $.prototype, "gallery", void 0), q([B("ods-header")], $.prototype, "header", void 0), q([B(".shell")], $.prototype, "editor", void 0), q([B("ods-inspector")], $.prototype, "inspector", void 0), $ = q([L("ods-app")], $);
//#endregion
export { $ as OdsApp };
