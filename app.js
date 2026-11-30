// Live link used when feeds can't be loaded. Replace with your published Lovable address.
const LIVE_URL = "https://id-preview--11b49c36-d4b6-490a-a783-49e38f67d28d.lovable.app";
const sources = [
  { name: "BBC Somali", area: "federaal", tab: "news", political: false, site: "https://www.bbc.com/somali", feed: "https://feeds.bbci.co.uk/somali/rss.xml" },
  { name: "Hiiraan Online", area: "federaal", tab: "news", political: true, site: "https://www.hiiraan.com", feed: "https://www.hiiraan.com/news.xml" },
  { name: "Radio Dalsan", area: "federaal", tab: "news", political: false, site: "https://www.radiodalsan.com", feed: "https://www.radiodalsan.com/feed/" },
  { name: "Puntland Post", area: "waqooyi-bari", tab: "news", political: true, site: "https://puntlandpost.net", feed: "https://puntlandpost.net/feed/" },
];
const tabs = [["news", "News"], ["reddit", "X (Twitter)"], ["government", "Government"], ["local", "Waqooyi Bari"]];
const areas = [["waqooyi-bari", "Waqooyi Bari"], ["federaal", "Federaalka"]];
const icons = { news: "📰", reddit: "𝕏", government: "🏛", local: "📍" };
const st = { tab: "news", area: "waqooyi-bari", compact: true, hide: false, q: "", news: {}, loading: true };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ago = (iso) => {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return Math.max(m, 1) + "m";
  if (m < 1440) return Math.round(m / 60) + "h";
  return Math.round(m / 1440) + "d";
};

const toStory = (title, link, raw) => {
  const tmp = document.createElement("div"); tmp.innerHTML = title || "";
  let d = null;
  if (raw) { const r = String(raw); d = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(r) ? r.replace(" ", "T") + "Z" : r); }
  return { title: tmp.textContent.trim(), link: (link || "").trim(), date: d && !isNaN(d) ? d.toISOString() : null };
};
async function fetchFeed(url) {
  try {
    const res = await fetch("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(url), { signal: AbortSignal.timeout(12000) });
    const j = await res.json();
    const items = (j.items || []).slice(0, 6).map((i) => toStory(i.title, i.link || i.guid, i.pubDate)).filter((s) => s.title && s.link.startsWith("http"));
    if (items.length) return items;
  } catch (e) { /* fall back to relay */ }
  try {
    const res = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent(url), { signal: AbortSignal.timeout(12000) });
    const doc = new DOMParser().parseFromString(await res.text(), "text/xml");
    return [...doc.querySelectorAll("item")].slice(0, 6).map((it) => {
      const g = (n) => (it.getElementsByTagName(n)[0]?.textContent || "").trim();
      return toStory(g("title"), g("link") || g("guid"), g("pubDate"));
    }).filter((s) => s.title && s.link.startsWith("http"));
  } catch (e) { return []; }
}

async function load() {
  const entries = await Promise.all(sources.map(async (s) => [s.name, await fetchFeed(s.feed)]));
  st.news = Object.fromEntries(entries); st.loading = false; render();
}

function render() {
  const tabBtn = (t, l) => `<button data-tab="${t}" class="border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${st.tab === t ? "border-accent-red text-accent-red" : "border-transparent text-muted-ink hover:text-foreground"}">${l}</button>`;
  $("toptabs").innerHTML = tabs.map(([t, l]) => tabBtn(t, l)).join("");
  $("bottomtabs").innerHTML = tabs.map(([t, l]) => `<button data-tab="${t}" aria-label="${l}" class="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${st.tab === t ? "text-accent-red" : "text-muted-ink"}"><span class="text-lg leading-none">${icons[t]}</span><span class="truncate">${l}</span></button>`).join("");
  $("tablabel").textContent = tabs.find(([t]) => t === st.tab)[1];
  $("areas").style.display = st.tab === "news" ? "" : "none";
  $("areas").innerHTML = areas.map(([a, l]) => `<button data-area="${a}" class="flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${st.area === a ? "bg-accent-red text-primary-foreground" : "text-muted-ink"}">${l}</button>`).join("");
  $("compact").textContent = st.compact ? "Full view" : "Compact view";
  const ql = st.q.toLowerCase();
  const list = sources.filter((s) => s.area === st.area && s.tab === st.tab && (!st.hide || !s.political) &&
    (s.name.toLowerCase().includes(ql) || (st.news[s.name] || []).some((h) => h.title.toLowerCase().includes(ql))));
  const anyLoaded = Object.values(st.news).some((v) => v.length);
  if (!list.length) {
    $("list").innerHTML = `<article class="rounded-2xl border border-dashed border-line bg-card p-8 text-center text-muted-ink md:col-span-2">No live sources in this section yet.</article>`;
    return;
  }
  $("list").innerHTML = list.map((s) => {
    const items = st.news[s.name] || [];
    let body;
    if (st.loading) body = `<li class="py-3 text-sm text-muted-ink">Loading latest stories…</li>`;
    else if (!items.length) body = `<li class="py-3 text-sm text-muted-ink">Stories couldn't be loaded right now.${anyLoaded ? "" : ` <a class="font-medium text-accent-red" href="${LIVE_URL}" target="_blank" rel="noopener">Open the live version →</a>`}</li>`;
    else body = items.slice(0, st.compact ? 4 : 6).map((h) => `<li class="border-b border-line-soft text-sm last:border-0 ${st.compact ? "py-2" : "py-3.5"}"><a href="${esc(h.link)}" target="_blank" rel="noopener noreferrer" class="flex gap-2 hover:text-accent-red"><span class="text-accent-red">↗</span><span class="min-w-0 flex-1">${esc(h.title)}</span><span class="shrink-0 text-xs text-muted-ink">${ago(h.date)}</span></a></li>`).join("");
    return `<article class="rounded-2xl border border-line bg-card shadow-xs transition-shadow hover:shadow-md">
      <div class="flex items-center gap-3 border-b border-line-soft px-4 py-3">
        <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-mast font-display font-bold text-accent-red">${s.name.charAt(0)}</span>
        <h3 class="min-w-0 flex-1 truncate font-semibold">${s.name}</h3>
        ${s.political ? `<span class="shrink-0 rounded-full bg-mast px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-ink">Politics</span>` : ""}
      </div>
      <ul class="px-4">${body}</ul>
      <a href="${s.site}" target="_blank" rel="noopener noreferrer" class="block px-4 pb-3 pt-1 text-sm font-medium text-accent-red">More from ${s.name} →</a>
    </article>`;
  }).join("");
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab]"); if (t) { st.tab = t.dataset.tab; render(); }
  const a = e.target.closest("[data-area]"); if (a) { st.area = a.dataset.area; render(); }
});
$("compact").onclick = () => { st.compact = !st.compact; render(); };
$("hide").onchange = (e) => { st.hide = e.target.checked; render(); };
$("q").oninput = (e) => { st.q = e.target.value; render(); };
$("date").textContent = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" }).format(new Date());
render(); load(); setInterval(load, 10 * 60000);
