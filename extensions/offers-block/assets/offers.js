(function () {
var D = document, qs = function (s) { return D.querySelector(s); }, sh = window.Shopify, mem = String(Date.now());
function rootUrl(b) {
var r = (sh && sh.routes && sh.routes.root) || b.getAttribute("data-root-url") || "/";
return r.slice(-1) === "/" ? r : r + "/";
}
function seedFor(id) {
try {
var k = "bf-offer-seed-" + id, v = sessionStorage.getItem(k);
if (v) return v;
v = String(Math.floor(Math.random() * 1e9));
sessionStorage.setItem(k, v);
return v;
} catch (e) { return mem + id; }
}
function shuffle(items, txt) {
var a = items.slice(), s = 2166136261, i, n, j, t;
for (i = 0; i < txt.length; i++) { s ^= txt.charCodeAt(i); s = Math.imul(s, 16777619); }
s = s >>> 0 || 1;
for (n = a.length - 1; n > 0; n--) {
s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
j = s % (n + 1); t = a[n]; a[n] = a[j]; a[j] = t;
}
return a;
}
function formatPrice(cents, cur) {
var amt = Number(cents) / 100, c = cur || (sh && sh.currency && sh.currency.active) || "USD";
try { return new Intl.NumberFormat(undefined, { style: "currency", currency: c }).format(amt); }
catch (e) { return amt.toFixed(2); }
}
function addOfferItem(root, variantId) {
return fetch(root + "cart/add.js", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ items: [{ id: variantId, quantity: 1 }] }),
}).then(function (r) {
if (!r.ok) throw 0;
return r.json();
}).then(function () {
window.location.reload();
});
}
function sendEvent(root, id, type) {
var body = JSON.stringify({ offerId: id, type: type }), url = root + "apps/bowlful/event";
try { if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))) return; } catch (e) { /* */ }
fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true }).catch(function () {});
}
function loadProduct(root, h) {
return fetch(root + "products/" + encodeURIComponent(h) + ".js").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
}
function mapLimit(items, lim, fn) {
var idx = 0, act = 0, res = new Array(items.length);
return new Promise(function (done) {
function next() {
if (idx >= items.length && act === 0) return done(res);
while (act < lim && idx < items.length) (function (c) {
act++; fn(items[c]).then(function (v) { res[c] = v; act--; next(); });
})(idx++);
}
next();
});
}
function variantOf(p) {
var vs = p.variants || [];
for (var i = 0; i < vs.length; i++) if (vs[i].available) return vs[i];
return vs[0] || null;
}
function el(tag, cls, txt) {
var n = document.createElement(tag);
if (cls) n.className = cls;
if (txt) n.textContent = txt;
return n;
}
function render(block, offer, products, root, currency) {
block.replaceChildren();
block.hidden = false;
block.appendChild(el("h2", "bf-offers__title", offer.title || ""));
var list = el("ul", "bf-offers__grid");
block.appendChild(list);
products.forEach(function (p) {
var item = el("li", "bf-offers__card"), img = el("img", "bf-offers__image"), src = p.featured_image;
img.alt = p.title || ""; img.width = 400; img.height = 400; img.loading = "lazy";
if (src && typeof src === "object") src = src.src;
if (src) img.src = src;
item.appendChild(img);
item.appendChild(el("p", "bf-offers__name", p.title || ""));
var price = el("p", "bf-offers__price", formatPrice(p.price, currency));
item.appendChild(price);
var vs = p.variants || [], sel = variantOf(p), vSel = null;
var pick = function (id) { return vs.filter(function (v) { return String(v.id) === id; })[0] || null; };
if (vs.length > 1) {
vSel = el("select", "bf-offers__variant");
vSel.setAttribute("aria-label", "Choose a variant for " + (p.title || "product"));
vs.forEach(function (v) {
var o = el("option", "", (v.title || "") + (v.available ? "" : " (Sold out)"));
o.value = String(v.id); o.disabled = !v.available;
vSel.appendChild(o);
});
if (sel) vSel.value = String(sel.id);
vSel.disabled = !sel;
if (sel && sel.price != null) price.textContent = formatPrice(sel.price, currency);
var wrap = el("div", "bf-offers__variant-wrap");
wrap.appendChild(vSel);
item.appendChild(wrap);
}
var btn = el("button", "bf-offers__button", "Add");
btn.type = "button";
btn.setAttribute("aria-label", "Add " + (p.title || "product"));
btn.disabled = !sel || !sel.available;
if (vSel) vSel.addEventListener("change", function () {
sel = pick(vSel.value);
if (sel && sel.price != null) price.textContent = formatPrice(sel.price, currency);
btn.disabled = !sel || !sel.available;
});
btn.addEventListener("click", function () {
var v = vSel ? pick(vSel.value) : variantOf(p);
if (!v) return;
btn.disabled = true; btn.classList.add("is-loading"); btn.setAttribute("aria-busy", "true"); btn.textContent = "";
addOfferItem(root, v.id).then(function () {
btn.classList.remove("is-loading"); btn.removeAttribute("aria-busy"); btn.textContent = "Added";
sendEvent(root, offer.offerId, "add_to_cart");
}).catch(function () {
btn.classList.remove("is-loading"); btn.removeAttribute("aria-busy"); btn.disabled = false; btn.textContent = "Add";
var err = item.querySelector(".bf-offers__error") || el("p", "bf-offers__error");
err.textContent = "Couldn't add. Try again.";
if (!err.parentNode) item.appendChild(err);
});
});
item.appendChild(btn);
list.appendChild(item);
});
block.style.minHeight = block.offsetHeight + "px";
}
function watchImpression(block, root, id) {
if (!window.IntersectionObserver) return sendEvent(root, id, "impression");
var sent = false, ob = new IntersectionObserver(function (es) {
es.forEach(function (e) { if (!sent && e.intersectionRatio >= 0.5) { sent = true; ob.disconnect(); sendEvent(root, id, "impression"); } });
}, { threshold: 0.5 });
ob.observe(block);
}
function pickProducts(root, offer, cartIds) {
var cands = (offer.candidates || []).slice();
if (offer.orderMode === "auto") cands = shuffle(cands, seedFor(offer.offerId));
var limit = Math.max(1, Math.min(8, Number(offer.limit) || 4)), chosen = [], cur = 0;
function next() {
if (chosen.length >= limit || cur >= cands.length) return Promise.resolve(chosen.slice(0, limit));
var batch = cands.slice(cur, cur + 6); cur += batch.length;
return mapLimit(batch, 6, function (c) { return loadProduct(root, c.handle); }).then(function (ps) {
ps.forEach(function (p) {
if (chosen.length < limit && p && p.available !== false && !(offer.skipInCart && cartIds[String(p.id)])) chosen.push(p);
});
return next();
});
}
return next();
}
function start(block) {
if (block.getAttribute("data-design-mode") === "true") return;
var pid = block.getAttribute("data-product-id");
if (!pid) return;
var root = rootUrl(block);
fetch(root + "apps/bowlful/offer?product_id=" + encodeURIComponent(pid))
.then(function (r) { return r.ok ? r.json() : null; })
.then(function (offer) {
if (!offer || !offer.offerId) return null;
return fetch(root + "cart.js").then(function (r) { return r.ok ? r.json() : { items: [] }; }).catch(function () { return { items: [] }; }).then(function (cart) {
var ids = {};
if (offer.skipInCart) (cart.items || []).forEach(function (i) { if (i.product_id) ids[String(i.product_id)] = true; });
var cur = (sh && sh.currency && sh.currency.active) || cart.currency || "";
return { offer: offer, cartIds: ids, currency: cur };
});
})
.then(function (s) {
if (!s) return;
return pickProducts(root, s.offer, s.cartIds).then(function (ps) {
if (!ps.length) { block.hidden = true; block.replaceChildren(); return; }
render(block, s.offer, ps, root, s.currency);
watchImpression(block, root, s.offer.offerId);
});
})
.catch(function () { block.hidden = true; });
}
function boot() {
var nodes = [].slice.call(D.querySelectorAll("[data-bf-offers]"));
var placed = nodes.some(function (n) { return n.getAttribute("data-bf-source") !== "embed"; });
nodes.forEach(function (n) {
if (n.getAttribute("data-bf-source") === "embed") {
if (placed) { n.hidden = true; return; }
var host = qs("form[action*='/cart/add']");
if (host) host.insertAdjacentElement("afterend", n);
}
start(n);
});
}
if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
else boot();
})();
