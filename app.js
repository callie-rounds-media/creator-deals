(() => {
  const API = "https://cr-creator-deals.netlify.app/api/deals";
  const DECK = "https://callie-rounds-media.github.io/vavada-deck/"; // public photos of our creator list
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const usd = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 });
  const vids = (n) => n + (n === 1 ? " video" : " videos");
  const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const num = (v) => { const s = String(v).replace(/[$,\s]/g, ""); return /^\d+$/.test(s) ? Number(s) : NaN; };
  const deal = (o) => `${vids(o.videos)} for ${usd(o.price)}`;
  const dlg = $("#dlg"), form = $("#form");
  let data = null, tab = "all", key = "", last = "", seq = 0;

  const readKey = () => { key = new URLSearchParams(location.hash.slice(1)).get("k") || ""; };

  async function call(body) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(API, { method: body ? "POST" : "GET", signal: ctl.signal, cache: "no-store",
        headers: { authorization: "Bearer " + key, ...(body && { "content-type": "application/json" }) }, body: body && JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || "Something went wrong. Please try again."), { code: r.status });
      return j;
    } catch (e) {
      if (e.code) throw e;
      throw new Error("Couldn't connect, so nothing was confirmed. Check your internet and try again.");
    } finally { clearTimeout(t); }
  }
  async function refresh() {
    const mine = ++seq;
    try {
      const d = await call();
      if (mine === seq) { data = d; render(); }
    } catch (e) {
      if (mine !== seq) return;
      if (!data || e.code === 401) {
        data = null; last = "";
        $("#totals").hidden = $("#tabs").hidden = $("#add").hidden = true; $("#intro").textContent = "";
        $("#list").innerHTML = `<p class="empty">${esc(e.code === 401 ? "This link isn't valid. Please open the full link you were sent." : e.message)}</p>`;
      }
    }
  }
  let toastT;
  function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200); }

  const handle = (u) => { try { return new URL(u).pathname.split("/").filter(Boolean)[0] || ""; } catch { return ""; } };
  function avatar(c) {
    const h = handle(c.instagram), ini = c.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
    return `<div class="av">${esc(ini)}${h ? `<img alt="" loading="lazy" src="${esc(DECK + "creators-img/" + encodeURIComponent(h) + ".jpg")}">` : ""}</div>`;
  }
  function card(c) {
    const admin = data.role === "admin", s = c.suggestion, a = c.approval;
    let state = "", acts = "";
    const b = (act, label, p) => `<button class="btn${p ? " primary" : ""}" data-act="${act}">${label}</button>`;
    if (c.status === "approved") {
      const terms = a.terms === "nofee" ? "No fee. Future deals run through us." : `10% fee of ${usd(a.fee)} added. Total ${usd(a.total)}.`;
      state = `<div class="state yes"><b>Approved ${esc(day(a.at))}</b><p>${terms}</p></div>`;
      if (admin) acts = b("reopen", "Reopen") + b("edit", "Edit details");
    } else if (c.status === "suggested") {
      state = `<div class="state ask"><b>${admin ? "They" : "You"} suggested ${esc(deal(s))}</b>${s.note ? `<p>${esc(s.note)}</p>` : ""}${admin ? "" : "<p>We'll check with the creator.</p>"}</div>`;
      acts = admin ? b("respond", "Reply", 1) + b("edit", "Edit") : b("suggest", "Edit") + b("withdraw", "Withdraw");
    } else {
      if (c.updated) state = `<div class="state new"><b>${admin ? "New offer sent" : "New offer"}</b><p>${admin ? "Waiting for them to approve." : "Updated after your suggestion."}</p></div>`;
      acts = admin ? b("edit", "Edit") : b("approve", "Approve", 1) + b("suggest", "Suggest a change");
    }
    const links = [["Instagram", c.instagram], ["TikTok", c.tiktok], ["Facebook", c.facebook]].filter((l) => l[1])
      .map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${n}</a>`).join("");
    return `<article class="card" data-id="${esc(c.id)}"><div class="who">${avatar(c)}<div><h2>${esc(c.name)}</h2>${c.audience ? `<p class="aud">${esc(c.audience)}</p>` : ""}</div></div>
      <div class="offer"><strong>${usd(c.offer.price)}</strong><span>${vids(c.offer.videos)}${c.offer.videos > 1 ? `, ${usd(c.offer.price / c.offer.videos)} each` : ""}</span></div>
      ${links ? `<div class="links">${links}</div>` : ""}${state}<div class="acts">${acts}</div></article>`;
  }
  function render() {
    const sig = JSON.stringify(data) + tab;
    if (sig === last) return; last = sig;
    const admin = data.role === "admin", all = data.creators, by = (s) => all.filter((c) => c.status === s);
    $("#intro").textContent = admin ? "Add creators and reply to suggestions here. The brand sees every change."
      : "Approve a creator or suggest a different offer. Every video is posted on all the platforms listed, and you get the raw footage to use on your channels in perpetuity.";
    $("#add").hidden = !admin;
    const ok = by("approved");
    $("#totals").hidden = $("#tabs").hidden = false;
    $("#totals").innerHTML = [[ok.length + " of " + all.length, "creators approved"], [ok.reduce((n, c) => n + c.offer.videos, 0), "videos approved"], [usd(ok.reduce((n, c) => n + c.approval.total, 0)), "approved total"]]
      .map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join("");
    const tabs = [["all", "All", all], ["review", "To review", by("review")], ["suggested", "Suggested", by("suggested")], ["approved", "Approved", ok]];
    $("#tabs").innerHTML = tabs.map(([id, l, x]) => `<button data-tab="${id}" aria-pressed="${tab === id}">${l}<i>${x.length}</i></button>`).join("");
    const rank = admin ? { suggested: 0, review: 1, approved: 2 } : { review: 0, suggested: 1, approved: 2 };
    const show = [...tabs.find((t) => t[0] === tab)[2]].sort((a, b) => rank[a.status] - rank[b.status]);
    $("#list").innerHTML = show.map(card).join("") || `<p class="empty">${all.length ? "Nothing here right now." : "No creators yet."}</p>`;
  }

  // ---- dialogs
  const offerFields = (o) => `<div class="two"><label class="f">Videos<span class="step"><button type="button" data-step="-1" aria-label="Fewer videos"><svg width="14" height="14" stroke="currentColor" stroke-width="2"><path d="M1 7h12"/></svg></button><input type="text" inputmode="numeric" name="videos" value="${o ? o.videos : 1}" autocomplete="off"><button type="button" data-step="1" aria-label="More videos"><svg width="14" height="14" stroke="currentColor" stroke-width="2"><path d="M1 7h12M7 1v12"/></svg></button></span></label>
    <label class="f">Total price (USD)<span class="money"><input type="text" inputmode="numeric" name="price" value="${o ? o.price.toLocaleString("en-US") : ""}" autocomplete="off"></span></label></div><p class="each"></p>`;
  const foot = (label) => `<p class="err" role="alert"></p><div class="acts"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">${label}</button></div>`;
  let submit = null;
  function open(html, onSubmit) { form.innerHTML = html; submit = onSubmit; each(); dlg.showModal(); }
  function each() {
    const p = $(".each", form); if (!p) return;
    const v = num(form.videos.value), t = num(form.price.value);
    p.textContent = v > 0 && t > 0 ? `${usd(t / v)} per video` : "";
  }
  const offerVals = () => ({ videos: num(form.videos.value), price: num(form.price.value) });
  async function act(body, done) { seq++; const d = await call(body); seq++; data = d; render(); toast(done); }

  const open_ = {
    approve(c) {
      const fee = Math.round(c.offer.price * 0.1), first = esc(c.name.split(" ")[0]);
      const opt = (v, t, d, total, on) => `<label class="opt"><input type="radio" name="terms" value="${v}"${on ? " checked" : ""}><span><b>${t}</b><span>${d}</span></span><em>${usd(total)}</em></label>`;
      open(`<div><h3>Approve ${esc(c.name)}</h3><p class="sub">${esc(deal(c.offer))}</p></div>
        ${c.noFeeOption ? opt("nofee", "No fee", `All future deals with ${first} run through us.`, c.offer.price) : ""}
        ${opt("fee", "10% fee", `You're free to work with ${first} directly after this.`, c.offer.price + fee, !c.noFeeOption)}${foot("Approve deal")}`,
        () => {
          const t = new FormData(form).get("terms");
          if (!t) throw new Error("Choose one of the options.");
          return act({ action: "approve", id: c.id, rev: c.rev, terms: t }, c.name + " approved");
        });
    },
    suggest(c) {
      const s = c.suggestion;
      open(`<div><h3>Suggest a change</h3><p class="sub">${esc(c.name)}'s offer is ${esc(deal(c.offer))}.</p></div>${offerFields(s || c.offer)}
        <label class="f">Note (optional)<textarea name="note" maxlength="500">${esc(s ? s.note : "")}</textarea></label>${foot("Send suggestion")}`,
        () => act({ action: "suggest", id: c.id, rev: c.rev, ...offerVals(), note: form.note.value }, "Suggestion sent"));
    },
    withdraw(c) {
      open(`<div><h3>Withdraw your suggestion?</h3><p class="sub">${esc(c.name)} goes back to ${esc(deal(c.offer))}.</p></div>${foot("Withdraw")}`,
        () => act({ action: "withdraw", id: c.id, rev: c.rev }, "Suggestion withdrawn"));
    },
    respond(c) {
      open(`<div><h3>Reply to their suggestion</h3><p class="sub">They asked for ${esc(deal(c.suggestion))}. The offer was ${esc(deal(c.offer))}. Send these numbers to agree, or change them. They approve it next.</p></div>${offerFields(c.suggestion)}${foot("Send offer")}`,
        () => act({ action: "respond", id: c.id, rev: c.rev, ...offerVals() }, "Offer sent"));
    },
    reopen(c) {
      open(`<div><h3>Reopen this deal?</h3><p class="sub">${esc(c.name)} will need to be approved again.</p></div>${foot("Reopen")}`,
        () => act({ action: "reopen", id: c.id, rev: c.rev }, "Deal reopened"));
    },
    edit(c) {
      const locked = c && c.status === "approved", f = (n, l, ph = "") => `<label class="f">${l}<input type="text" name="${n}" value="${esc(c ? c[n] : "")}" placeholder="${ph}" autocomplete="off"></label>`;
      open(`<h3>${c ? "Edit creator" : "Add creator"}</h3>${f("instagram", "Instagram link")}<div class="two">${f("name", "Name")}${f("audience", "Followers", "265K on Instagram")}</div>
        <div class="two">${f("tiktok", "TikTok link")}${f("facebook", "Facebook link")}</div>
        ${locked ? "" : offerFields(c && c.offer) + `<label class="chk"><input type="checkbox" name="noFeeOption"${c && c.noFeeOption ? " checked" : ""}>Offer the no-fee option</label>`}
        ${foot(c ? "Save" : "Add creator")}${c ? `<button type="button" class="plain" data-remove>Remove creator</button>` : ""}`,
        () => {
          const b = { action: "save", noFeeOption: locked ? c.noFeeOption : form.noFeeOption.checked, ...(locked ? c.offer : offerVals()) };
          for (const n of ["name", "audience", "instagram", "tiktok", "facebook"]) b[n] = form[n].value;
          if (c) Object.assign(b, { id: c.id, rev: c.rev });
          return act(b, c ? "Saved" : b.name.trim() + " added");
        });
      if (!c) autofill();
      const rm = $("[data-remove]", form);
      if (rm) rm.onclick = () => open(`<div><h3>Remove ${esc(c.name)}?</h3><p class="sub">The brand won't see this creator anymore.</p></div>${foot("Remove")}`,
        () => act({ action: "remove", id: c.id, rev: c.rev }, c.name + " removed"));
    },
  };
  // Pasting the Instagram link of anyone on our creator list fills in their name and followers.
  let listP;
  function autofill() {
    listP ||= new Promise((ok) => { const s = document.createElement("script"); s.src = DECK + "creators.js"; s.onload = () => ok(window.CREATORS || []); s.onerror = () => ok([]); document.head.append(s); });
    const ig = form.instagram, f = form.elements;
    ig.addEventListener("input", async () => {
      const raw = ig.value.trim(), h = handle(/^https?:/i.test(raw) ? raw : "https://" + raw).toLowerCase(), hit = h && (await listP).find((x) => x.h.toLowerCase() === h);
      if (!hit || !ig.isConnected) return;
      if (!f.name.value) f.name.value = hit.name;
      if (!f.audience.value) f.audience.value = (hit.f >= 1e6 ? (hit.f / 1e6).toFixed(1) + "M" : Math.floor(hit.f / 1e3) + "K") + " on Instagram";
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("[type=submit]", form), err = $(".err", form);
    if (btn.disabled) return;
    err.textContent = ""; btn.disabled = true;
    try { await submit(); dlg.close(); }
    catch (x) { err.textContent = x.message; btn.disabled = false; if (x.code === 409 || x.code === 404) { dlg.close(); toast(x.message); refresh(); } }
  });
  form.addEventListener("input", each);
  form.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) return dlg.close();
    const st = e.target.closest("[data-step]");
    if (st) { e.preventDefault(); form.videos.value = Math.min(100, Math.max(1, (num(form.videos.value) || 1) + Number(st.dataset.step))); each(); }
  });
  $("#list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const c = data.creators.find((x) => x.id === b.closest(".card").dataset.id);
    if (c) open_[b.dataset.act](c);
  });
  $("#list").addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.remove(); }, true);
  $("#tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) { tab = b.dataset.tab; render(); $(`[data-tab=${tab}]`).focus({ preventScroll: true }); } });
  $("#add").addEventListener("click", () => open_.edit(null));
  addEventListener("hashchange", () => { readKey(); data = null; last = ""; refresh(); });
  addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden && !dlg.open) refresh(); }, 45000);
  readKey(); refresh();
})();
