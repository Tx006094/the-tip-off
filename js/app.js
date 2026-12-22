/* The Tip-Off — where to watch women's basketball. */
(() => {
  "use strict";

  const ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball";
  const DAYS_AHEAD = 10;
  const NATIONAL = new Set(["abc", "cbs", "nbc", "fox", "ion", "espn", "espn2", "fs1", "prime", "peacock", "tnt", "trutv", "tsn", "ctv", "cbc"]);
  const BROADCAST = new Set(["abc", "cbs", "nbc", "fox", "ctv", "cbc"]);
  const SITE = "The Tip-Off";
  const BASE_TITLE = document.title;
  const VIEW_TITLES = {
    home: BASE_TITLE,
    teams: "Women's Basketball Teams: Schedules & Where to Watch | The Tip-Off",
    platforms: "Women's Basketball Streaming Services & Prices | The Tip-Off",
    feature: BASE_TITLE,
    more: "More | The Tip-Off",
  };
  // New phone layout: each featured banner gets its own page (#featured/<id>).
  const FEATURES = {
    "wnba-2027": { title: "The 2027 WNBA Schedule Is Out | The Tip-Off", html: () => wnba27BannerHTML() },
    "players-era": { title: "Players Era Showcase: Where to Watch | The Tip-Off", html: () => playersEraHTML() },
  };
  let featurePage = "";

  const state = {
    games: [],
    teams: [],
    news: [],
    league: "all",
    price: "all",
    q: "",
    view: "home",
    loading: true,
    liveFailed: false,
    favs: loadFavs(),
    pendingOpen: null,
    region: initialRegion(),
    mine: loadMine(), // ids from SERVICES (js/services.js) the viewer has
  };
  const gameById = new Map();
  const teamByKey = new Map();
  const scheduleCache = new Map();

  // ---------- helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const hex = (c, fallback = "3f3f46") => "#" + (/^[0-9a-f]{6}$/i.test(c || "") ? c : fallback);
  const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const dayKey = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  /** Run an animation from js/motion-fx.js if it's there; the site works the same without it. */
  const fx = (name, ...args) => window.FX?.[name]?.(...args);

  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    card: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.5h18"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/></svg>',
    ext: '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:2.4"><path d="M7 17 17 7M9 7h8v8"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M9 20h6M10 17h4"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    tv: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  };

  // ---------- region (US / Canada) ----------
  // Order: ?region= in the link, then the viewer's saved choice, then a guess from time zone / language.
  function initialRegion() {
    const CA_ZONES = /^America\/(Toronto|Montreal|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Glace_Bay|Goose_Bay|Whitehorse|Yellowknife|Iqaluit|Rankin_Inlet|Resolute|Cambridge_Bay|Inuvik|Dawson|Dawson_Creek|Creston|Fort_Nelson|Swift_Current|Thunder_Bay|Nipigon|Rainy_River|Atikokan|Blanc-Sablon|Pangnirtung)$/;
    const fromUrl = new URLSearchParams(location.search).get("region");
    if (fromUrl === "ca" || fromUrl === "us") return fromUrl;
    try { const saved = localStorage.getItem("fc-region"); if (saved === "ca" || saved === "us") return saved; } catch { /* storage unavailable */ }
    let tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* old browser */ }
    if (CA_ZONES.test(tz) || (navigator.languages || [navigator.language]).some((l) => /-CA$/i.test(l || ""))) return "ca";
    return "us";
  }

  function loadFavs() {
    try { return new Set(JSON.parse(localStorage.getItem("fc-favs") || "[]")); } catch { return new Set(); }
  }
  function saveFavs() {
    try { localStorage.setItem("fc-favs", JSON.stringify([...state.favs])); } catch { /* storage unavailable */ }
  }
  function loadMine() {
    try { return new Set(JSON.parse(localStorage.getItem("fc-services") || "[]")); } catch { return new Set(); }
  }
  function saveMine() {
    try { localStorage.setItem("fc-services", JSON.stringify([...state.mine])); } catch { /* storage unavailable */ }
  }

  // ---------- dates & times (always shown with the viewer's time zone) ----------
  const fmtTime = (d) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  function dayLabel(d, style = "short") {
    const diff = Math.round((dayKey(d) - dayKey(new Date())) / 86400000);
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    if (diff === -1) return "Yesterday";
    return d.toLocaleDateString(undefined, style === "long" ? { weekday: "long", month: "long", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
  }
  function timeLabel(g) {
    return (g.tba && !g.timeKnown) || g.timeValid === false ? "Time TBA" : fmtTime(g.date);
  }
  function whenLabel(g, style = "short") {
    if (g.tba) return g.date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) + " · " + (g.timeKnown ? `First tip ${fmtTime(g.date)}` : "Time TBA");
    return `${dayLabel(g.date, style)} · ${timeLabel(g)}`;
  }

  function priceInfo(platforms) {
    const known = platforms.filter((p) => p.access !== "unknown");
    const free = platforms.filter((p) => isFreeAccess(p.access));
    if (free.length) return { kind: "free", free };
    if (!known.length) return { kind: "unknown", free };
    return { kind: "paid", free };
  }

  // ---------- my services ----------
  /** The viewer's services for the selected region. */
  const myServices = () => servicesFor(state.region).filter((s) => state.mine.has(s.id));
  const hasServices = () => myServices().length > 0;
  let covKey = "", covSet = new Set();
  /** Platform ids the viewer's services unlock (cached until the services or region change). */
  function myCoverage() {
    const key = state.region + "|" + [...state.mine].join(",");
    if (key !== covKey) { covKey = key; covSet = new Set(myServices().flatMap((s) => s.covers)); }
    return covSet;
  }
  /** Channels the viewer can watch now: free streams, plus anything their services cover. */
  const watchableWith = (platforms, cov = myCoverage()) => platforms.filter((p) => p.access === "free" || cov.has(p.id));
  const canWatch = (g, cov) => watchableWith(g.platforms, cov).length > 0;
  /** True when the game needs a paid service the viewer already has (and has no free option). */
  /** Whether a platform card passes the price filter (All / Free / Paid / My services). */
  const priceFilterPlatform = (p) => state.price === "all"
    || (state.price === "free" ? isFreeAccess(p.access)
      : state.price === "paid" ? !isFreeAccess(p.access)
        : p.access === "free" || myCoverage().has(p.id));
  const includedForMe = (g) => hasServices() && priceInfo(g.platforms).kind !== "free" && canWatch(g);

  // ---------- data loading ----------
  function dedupePlatforms(names) {
    const seen = new Map();
    for (const n of names) {
      const p = resolvePlatform(n);
      if (!p) continue;
      const key = p.id === "local" ? "local:" + p.name : p.id;
      if (!seen.has(key)) seen.set(key, p);
    }
    const rank = { free: 0, antenna: 1, paid: 2, tv: 3, unknown: 4 };
    return [...seen.values()].sort((a, b) => rank[a.access] - rank[b.access]);
  }

  // ---------- Canadian listings ----------
  // ESPN only publishes U.S. channels, so Canadian options come from each league's Canadian TV deal.
  const ESPN_FAMILY = new Set(["espn", "espn2", "espnu", "espnews", "espnplus", "espnunl", "abc", "secn", "secnplus", "accn", "accnx", "patriot"]);
  const isToronto = (t) => /toronto/i.test(t?.name || "");
  function canadaListing(g) {
    const us = new Set(g.us.map((p) => p.id));
    const ids = [];
    let note = "";
    const shared = g.us.filter((p) => inRegion(p, "ca") && p.id !== "prime" && p.id !== "leaguepass").map((p) => p.id);
    if (g.league === "wnba") {
      if (g.tba) ids.push(...LEAGUES.wnba.platformsCA);
      else if (g.away && (isToronto(g.home) || isToronto(g.away))) {
        if (us.has("prime")) ids.push("prime");
        ids.push("tsn", "tsnplus");
        note = "TSN carries every Toronto Tempo game in Canada. Select Tempo games also air free on CTV, so check CTV's listings closer to tip-off.";
      } else {
        if (us.has("prime")) ids.push("prime");
        ids.push("leaguepass");
        note = "TSN also carries select games from around the league, so check the TSN schedule for this one.";
      }
    } else if (g.league === "ncaa") {
      if (g.us.some((p) => ESPN_FAMILY.has(p.id))) {
        ids.push("tsnplus");
        note = "TSN carries ESPN's college games in Canada, mostly on TSN+. Bigger games and March Madness also air on TSN channels.";
      }
      ids.push(...shared);
      if (!ids.length && g.us.length) note = `We haven't found a Canadian broadcast for this game. Its U.S. ${g.us.length === 1 ? "channel" : "channels"} (${g.us.map((p) => p.name).join(", ")}) ${g.us.length === 1 ? "usually isn't" : "usually aren't"} available in Canada.`;
    } else if (g.league === "fiba") {
      if (g.id === "la28") { ids.push("cbc"); note = "CBC holds Canada's Olympic rights through 2032, with games free on CBC and CBC Gem."; }
      else { ids.push("tsn", "tsnplus"); note = "Bell Media has exclusive FIBA and Canada Basketball rights in Canada."; }
    } else if (g.league === "upshot") {
      ids.push(...shared);
      note = "UpShot's U.S. local TV partners aren't available in Canada. YouTube streams may be, but that isn't confirmed.";
    } else if (g.league === "unrivaled") {
      note = "Unrivaled hasn't announced a Canadian broadcaster for 2027. TSN+ carried it in Canada in 2025. Check unrivaled.basketball closer to tip-off.";
    }
    const seen = new Set();
    const platforms = ids.filter((id) => !seen.has(id) && seen.add(id)).map((id) => platformById(id, "ca")).filter(Boolean)
      .map((p) => ({ ...p, raw: p.name }));
    const rank = { free: 0, antenna: 1, paid: 2, tv: 3, unknown: 4 };
    platforms.sort((x, y) => rank[x.access] - rank[y.access]);
    return { platforms, note };
  }
  /** Keep the U.S. list on `g.us`; `g.platforms` and `g.regionNote` follow the selected region. */
  function regionalize(g) {
    g.us = g.platforms;
    delete g.platforms;
    let ca = null;
    Object.defineProperties(g, {
      platforms: { get() { return state.region === "ca" ? (ca ||= canadaListing(g)).platforms : g.us; }, enumerable: true },
      regionNote: { get() { return state.region === "ca" ? (ca ||= canadaListing(g)).note : ""; } },
    });
    return g;
  }
  const leaguePlatformIds = (lg) => (state.region === "ca" ? lg.platformsCA : lg.platforms) || [];
  const regionPlatforms = () => PLATFORMS.filter((p) => p.id !== "local" && inRegion(p, state.region)).map((p) => forRegion(p, state.region));

  function parseCompetitor(c) {
    const t = c.team || {};
    const logo = t.logo || (t.logos && t.logos[0] && t.logos[0].href) || "";
    const score = typeof c.score === "object" ? c.score?.displayValue : c.score;
    const rank = c.curatedRank?.current;
    return {
      id: t.id, name: t.displayName || t.name, short: t.shortDisplayName || t.location || t.displayName,
      abbr: t.abbreviation, logo, color: t.color,
      rank: rank && rank <= 25 ? rank : null, score: score ?? "", winner: !!c.winner, conf: t.conferenceId || "",
    };
  }

  function parseEspnEvent(e, leagueId) {
    const comp = (e.competitions || [])[0];
    if (!comp) return null;
    const cs = comp.competitors || [];
    const home = cs.find((c) => c.homeAway === "home") || cs[0];
    const away = cs.find((c) => c.homeAway === "away") || cs[1];
    if (!home || !away) return null;
    const names = [];
    for (const b of comp.broadcasts || []) {
      if (Array.isArray(b.names)) names.push(...b.names);
      if (b.media?.shortName) names.push(b.media.shortName);
    }
    for (const gb of comp.geoBroadcasts || []) if (gb.media?.shortName) names.push(gb.media.shortName);
    const st = comp.status?.type || e.status?.type || {};
    return regionalize({
      id: `${leagueId}-${e.id}`,
      league: leagueId,
      date: new Date(e.date),
      timeValid: comp.timeValid !== false,
      state: st.state || "pre",
      statusText: st.shortDetail || st.detail || "",
      home: parseCompetitor(home),
      away: parseCompetitor(away),
      neutral: !!comp.neutralSite,
      venue: comp.venue?.fullName || "",
      city: [comp.venue?.address?.city, comp.venue?.address?.state].filter(Boolean).join(", "),
      note: ((comp.notes || [])[0]?.headline || "").replace(/\s*[-–—,:]\s*[^-–—,:]*\b(Division|Bracket|Pod)\b.*$/i, "").trim(),
      platforms: dedupePlatforms(names),
      link: (e.links || []).find((l) => (l.rel || []).includes("summary"))?.href || (e.links || [])[0]?.href || "",
    });
  }

  /** ESPN sometimes lists a channel for only one game of an event. Games at the same event and
   *  venue borrow it; SEC home games with nothing listed fall back to SEC Network+. */
  const eventBase = (n) => n.replace(/\s*[-–—]\s*(Consolation|Championship|Final|Semifinal|Third Place|1st Round|First Round).*$/i, "");
  const SHOWCASE_EVENTS = new Set(); // named events where at least one game has a ranked team
  function fillMissingChannels(all) {
    const evKey = (g) => g.note && g.venue ? `${eventBase(g.note)}|${g.venue}` : "";
    for (const g of all) if (g.league === "ncaa" && g.note && (g.home?.rank || g.away?.rank)) SHOWCASE_EVENTS.add(eventBase(g.note));
    const known = new Map();
    for (const g of all) { const k = evKey(g); if (k && g.us.length && !known.has(k)) known.set(k, g); }
    for (const g of all) {
      if (g.us.length || g.league !== "ncaa") continue;
      const src = known.get(evKey(g));
      if (src) { g.us = src.us; continue; }
      if (g.home?.conf === "23" && !g.neutral) g.us = dedupePlatforms(["SECN+"]);
    }
  }

  async function getJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const saved = Number(r.headers.get("x-saved-at")); // set by sw.js on a saved copy (no connection)
    if (saved) staleAt = staleAt ? Math.min(staleAt, saved) : saved;
    return r.json();
  }
  let staleAt = 0; // when the scores on screen were saved, if they aren't fresh
  function syncOffline() {
    const bar = $("#offlineBar"); if (!bar) return;
    const off = !navigator.onLine;
    const d = new Date(staleAt), t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const when = !staleAt ? "" : dayKey(d) === dayKey(new Date()) ? t : `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${t}`;
    const msg = !off && !staleAt ? "" : `${off ? "You're offline." : "Can't reach live scores."} ${when ? `Showing games and scores saved ${when}.` : "Scores won't update until you reconnect."}`;
    if (bar.textContent !== msg) bar.textContent = msg;
    bar.hidden = !msg;
  }

  /** Returns { games, failed } — failed is true only if every request failed. */
  async function loadScoreboards() {
    const start = new Date();
    const dates = Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const d = new Date(start); d.setDate(d.getDate() + i); return ymd(d);
    });
    let ok = 0, total = 0;
    const jobs = [];
    for (const lg of ["ncaa", "wnba"]) {
      for (const d of dates) {
        total++;
        const url = `${ESPN}/${LEAGUES[lg].espn}/scoreboard?dates=${d}&limit=300${lg === "ncaa" ? "&groups=50" : ""}`;
        jobs.push(getJSON(url).then((j) => { ok++; return (j.events || []).map((e) => parseEspnEvent(e, lg)); }).catch(() => []));
      }
    }
    const all = (await Promise.all(jobs)).flat().filter(Boolean);
    fillMissingChannels(all);
    return { games: [...new Map(all.map((g) => [g.id, g])).values()], failed: total > 0 && ok === 0 };
  }

  function loadTeams() {
    const out = [];
    for (const lg of ["wnba", "ncaa"]) {
      for (const t of (typeof ESPN_TEAMS !== "undefined" && ESPN_TEAMS[lg]) || []) {
        out.push({ key: `${lg}:${t.id}`, league: lg, espnId: t.id, name: t.name, short: t.short, abbr: t.abbr, logo: t.logo, color: t.color });
      }
    }
    for (const [lg, list] of Object.entries(CURATED_TEAMS)) {
      for (const t of list) out.push({ key: `${lg}:${t.name}`, league: lg, name: t.name, short: t.name, color: t.color, logo: t.logo || "" });
    }
    for (const t of out) teamByKey.set(t.key, t);
    return out;
  }

  // ---------- 2027 WNBA schedule release ----------
  // ESPN's range queries fail, so: one team's 2027 schedule tells us the league schedule is out,
  // then a few single-day scoreboards find opening night. Cached; rechecked at most every 3 hours until found.
  const W27_KEY = "wnba27v1";
  let wnba27 = null; // { found, games: [raw ESPN events], at }
  try { wnba27 = JSON.parse(localStorage.getItem(W27_KEY) || "null"); } catch {}
  async function checkWnba27() {
    if (wnba27?.found || (wnba27 && Date.now() - wnba27.at < 3 * 3600e3)) return false;
    let next = { found: false, games: [], at: Date.now() };
    try {
      const sched = await getJSON(`${ESPN}/wnba/teams/5/schedule?season=2027`);
      const dates = (sched.events || []).map((e) => new Date(e.date)).filter((d) => d.getFullYear() === 2027 && d.getMonth() >= 3).sort((a, b) => a - b);
      if (dates.length) {
        const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");
        for (let back = 4; back >= 0; back--) {
          const d = new Date(dates[0].getTime() - back * 86400000);
          const j = await getJSON(`${ESPN}/wnba/scoreboard?dates=${ymd(d)}`).catch(() => null);
          if (j?.events?.length) { next = { found: true, games: j.events, at: Date.now(), seen: Date.now() }; break; }
        }
      }
    } catch { return false; }
    wnba27 = next;
    try { localStorage.setItem(W27_KEY, JSON.stringify(next)); } catch {}
    return next.found;
  }
  const wnba27Games = () => (wnba27?.found ? wnba27.games.map((e) => parseEspnEvent(e, "wnba")).filter(Boolean) : []);
  // The opening-night card: replaces the "Schedule TBA" placeholder once games are listed.
  function wnba27Card() {
    const gs = wnba27Games().sort((a, b) => a.date - b.date);
    if (!gs.length) return null;
    const pairs = gs.map((g) => `${g.away.short} at ${g.home.short}`);
    return regionalize({
      id: "wnba-2027-open", league: "wnba", date: gs[0].date, tba: true, timeValid: true,
      state: "pre", statusText: "", title: "WNBA 2027 Opening Night", timeKnown: true,
      subtitle: pairs.length > 3 ? `${pairs.slice(0, 3).join(" · ")} + ${pairs.length - 3} more` : pairs.join(" · "),
      expected: false, home: { name: "WNBA", short: "WNBA" }, away: null, venue: "", city: "", note: "",
      platforms: dedupePlatforms(gs.flatMap((g) => g.platforms.map((p) => p.name))),
      link: "https://www.wnba.com/schedule",
    });
  }
  // Each team's own 2027 schedule-release video (team sites / YouTube), Dec 2026. "" = none found.
  // Each team's 2027 schedule release post on Instagram (Dec 14, 2026); the Mystics' also plays from YouTube.
  const W27_VIDEOS = [
    ["Atlanta Dream", "@atlantadream", "https://www.instagram.com/p/Dg8RrRjsrKB/", "GhyUiSvhOIg"],
    ["Chicago Sky", "@chicagosky", "https://www.instagram.com/p/Dg8R5wazrXt/"],
    ["Dallas Wings", "@dallaswings", "https://www.instagram.com/p/Dg8SEcVArFK/"],
    ["Golden State Valkyries", "@valkyries", "https://www.instagram.com/p/Dg8QPsGzt8i/"],
    ["Houston Comets", "@houcomets", "https://www.instagram.com/p/Dg8Rv1SNdhB/"],
    ["Indiana Fever", "@indianafever", "https://www.instagram.com/p/Dg8SoHCSa0K/"],
    ["Las Vegas Aces", "@lvaces", "https://www.instagram.com/p/Dg8QiyXqbXF/"],
    ["Los Angeles Sparks", "@la_sparks", "https://www.instagram.com/p/Dg8R-bzE08D/", "i0N6wRgkj_c"],
    ["Minnesota Lynx", "@minnesotalynx", "https://www.instagram.com/p/Dg8R8jCk12L/"],
    ["New York Liberty", "@nyliberty", "https://www.instagram.com/p/Dg8QS0NJG7i/"],
    ["Phoenix Mercury", "@phoenixmercury", "https://www.instagram.com/p/Dg8RnaKRA0F/"],
    ["Portland Fire", "@portlandfirewnba", "https://www.instagram.com/p/Dg8R8ZcnguB/"],
    ["Seattle Storm", "@seattlestorm", "https://www.instagram.com/p/Dg8RokfzCiY/"],
    ["Toronto Tempo", "@torontotempo", "https://www.instagram.com/p/Dg8Q_ZTPdSz/"],
    ["Washington Mystics", "@washmystics", "https://www.instagram.com/p/Dg8QpBogvhZ/", "q4a9qQmSgNw"],
  ];
  function openW27Videos() {
    const logoOf = (n) => state.teams.find((t) => t.league === "wnba" && t.name === n);
    const rows = W27_VIDEOS.map(([team, label, url]) => {
      const tm = logoOf(team);
      const where = !url ? "" : /instagram/.test(url) ? "Instagram" : /youtu/.test(url) ? "YouTube" : /\/watch\/video\//.test(url) ? "Watch" : "Team site";
      const NEW = { "Houston Comets": "1611661316", "Toronto Tempo": "1611661332" };
      const fallback = NEW[team] ? `<img src="https://cdn.wnba.com/logos/wnba/${NEW[team]}/primary/${isLight() ? "L" : "D"}/logo.svg" alt="" width="36" height="36">` : "";
      const inner = `<span class="w27v-logo">${tm ? logoHTML(tm, { size: 36 }) : fallback}</span>
        <span class="w27v-name"><strong>${esc(team)}</strong><small>${esc(label || (where === "Instagram" ? "On their Instagram" : "On the team's schedule page"))}</small></span>
        ${where ? `<span class="w27v-go">${ICON.play}Watch</span>` : ""}`;
      return `<button type="button" class="w27v-row" data-w27-play="${esc(team)}">${inner}</button>`;
    }).join("");
    openModal(`<div class="w27v"><h2 id="modalTitle" class="w27v-title">2027 schedule release videos</h2>
      <p class="w27v-sub">The first 50-game season tips off May 7. Tap a team to watch its schedule reveal.</p><div class="w27v-list">${rows}</div>
      <div class="w27v-actions"><button type="button" class="btn btn-ghost" data-share>${ICON.share}Share all videos</button></div></div>`, "2027 schedule release videos");
    modalHash("videos");
  }

  /** One team's release video, played inside the window (Instagram embed, or YouTube for the Mystics). */
  const w27Slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  function playW27Video(team) {
    const v = W27_VIDEOS.find((x) => x[0] === team || w27Slug(x[0]) === team); if (!v) return false;
    team = v[0];
    const [, handle, url, yt] = v;
    const player = yt
      ? `<div class="w27v-yt"><iframe src="https://www.youtube-nocookie.com/embed/${esc(yt)}?autoplay=1" title="${esc(team)} 2027 schedule release" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`
      : `<div class="w27v-ig"><iframe src="${esc(url)}embed/" title="${esc(team)} 2027 schedule release" loading="lazy" scrolling="no" allowfullscreen></iframe></div>`;
    openModal(`<div class="w27v w27v-play"><button type="button" class="btn btn-ghost picker-back" data-w27-videos>${ICON.left}All teams</button>
      <h2 id="modalTitle" class="w27v-title">${esc(team)}</h2><p class="w27v-sub">2027 schedule release · ${esc(handle)}${yt ? " · YouTube" : ""}</p>
      <div class="w27v-player">${player}</div>
      <div class="w27v-actions"><button type="button" class="btn btn-ghost" data-share>${ICON.share}Share</button><a class="btn btn-ghost w27v-open" href="${esc(url)}" target="_blank" rel="noopener">Open on Instagram ${ICON.ext}</a></div></div>`, `${team} 2027 schedule release video`);
    modalHash("videos/" + w27Slug(team));
  }
  // Banner for 10 days after we first saw the schedule, until closed.
  function wnba27BannerHTML() {
    try { localStorage.removeItem("wnba27Closed"); } catch {}
    // Shows on every page load until opening night; the × hides it for this visit only.
    if (!wnba27?.found || wnba27BannerHTML.closed) return "";
    const open = wnba27Card();
    if (open && Date.now() > open.date.getTime()) return "";
    if (state.league !== "all" && state.league !== "wnba") return "";
    const card = wnba27Card();
    if (card) gameById.set(card.id, card);
    const when = card ? card.date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : "";
    return `<section class="w27" aria-label="2027 WNBA schedule released">
      <button type="button" class="w27-x" data-w27-close aria-label="Close">×</button>
      <span class="w27-kicker">Just released</span>
      <h2 class="w27-title">The 2027 WNBA schedule is out</h2>
      <p class="w27-dek">50 games a team. Opening night is ${esc(when)}. <a class="w27-follow" href="#teams">Follow your teams</a> and their games land at the top of your page.</p>
      <div class="w27-actions">
        <button type="button" class="btn btn-primary" data-game="wnba-2027-open">See opening night</button>
        <a class="btn btn-ghost w27-follow-btn" href="#teams">Follow your team</a>
        <button type="button" class="btn btn-ghost" data-w27-videos>${ICON.play}<span class="w27-lbl"><span class="w27-long">Team schedule release </span><span class="w27-v">videos</span></span></button>
      </div>
    </section>`;
  }

  function curatedGames() {
    return CURATED_EVENTS.map((e) => regionalize({
      id: e.id, league: e.league, date: new Date(e.date), tba: !!e.tba, timeValid: false,
      state: "pre", statusText: "", title: e.title, subtitle: e.subtitle, expected: e.expected,
      home: { name: e.home, short: e.home }, away: e.away ? { name: e.away, short: e.away } : null,
      venue: "", city: "", note: "",
      platforms: dedupePlatforms(e.platforms.map((id) => PLATFORMS.find((p) => p.id === id)?.name || id)),
      link: e.link,
    })).filter((g) => !(g.id === "wnba-2027" && wnba27?.found)).concat(unrivaledGames(), [wnba27Card()].filter(Boolean));
  }

  // Unrivaled's real schedule (js/leagues.js). Team ids match the club keys ("unrivaled:Mist BC").
  function unrivaledGames() {
    if (typeof UNRIVALED_GAMES === "undefined") return [];
    const club = (n) => { const t = teamByKey.get(`unrivaled:${n} BC`); return { id: `${n} BC`, name: `${n} BC`, short: n, logo: t?.logo || "", color: t?.color || "" }; };
    const tv = dedupePlatforms(["tnt", "trutv", "hbomax"].map((id) => PLATFORMS.find((p) => p.id === id)?.name || id));
    return UNRIVALED_GAMES.map(([date, away, home, event, venue, city, flex], i) => regionalize(away ? {
      id: `unr27-${i}`, league: "unrivaled", date: new Date(date), tba: false, timeValid: true,
      state: "pre", statusText: "", home: club(home), away: club(away), neutral: true,
      venue, city, note: event, flex: !!flex, expected: true,
      platforms: tv, link: "https://www.unrivaled.basketball/schedule",
    } : {
      id: `unr27-${i}`, league: "unrivaled", date: new Date(date), tba: true, timeValid: true,
      state: "pre", statusText: "", title: "Unrivaled 1-on-1 Tournament", subtitle: `${venue} · bracket TBA`,
      home: { name: "Unrivaled", short: "Unrivaled" }, away: null, venue, city, note: "", expected: true,
      platforms: tv, link: "https://www.unrivaled.basketball/schedule",
    }));
  }

  // ESPN article photos are ~1300px wide; ask ESPN's resizer for a thumbnail-sized copy.
  const newsPhoto = (url) => {
    const m = /^https:\/\/a\.espncdn\.com(\/photo\/[^?]+\.(?:jpg|png))$/.exec(url);
    if (m) return `https://a.espncdn.com/combiner/i?img=${m[1]}&w=240&h=135`;
    // Video thumbnails (about 576px wide) are small enough to use as they are.
    return /^https:\/\/(espnmedia-cdn\.akamaized\.net|s\.espncdn\.com)\//.test(url) ? url : "";
  };
  const NEWS_LEAGUES = ["wnba", "ncaa"]; // ESPN only has news feeds for these two; others come from js/news-data.js.
  async function loadNews() {
    const lists = await Promise.all(NEWS_LEAGUES.map((lg) =>
      getJSON(`${ESPN}/${LEAGUES[lg].espn}/news?limit=8`)
        .then((j) => (j.articles || []).map((a) => ({
          id: `news-${a.id || a.headline}`, league: lg, headline: a.headline,
          url: a.links?.web?.href || "", date: new Date(a.published || 0),
          img: (a.images || []).map((i) => newsPhoto(i.url || "")).find(Boolean) || "",
        })).filter((a) => a.headline && a.url))
        .catch(() => [])));
    if (typeof SITE_NEWS !== "undefined") {
      const cutoff = Date.now() - 45 * 86400000;
      const byLeague = new Map();
      for (const a of SITE_NEWS.articles || []) {
        const date = a.published ? new Date(a.published) : new Date(SITE_NEWS.updated);
        if (!LEAGUES[a.league] || !a.headline || !a.url || date < cutoff) continue;
        if (!byLeague.has(a.league)) byLeague.set(a.league, []);
        // Photos only from the league's own site (UpShot League posts come with one).
        const img = /^https:\/\/upshotleague\.com\/wp-content\//.test(a.img || "") ? a.img : "";
        byLeague.get(a.league).push({ id: `news-${a.id}`, league: a.league, headline: a.headline, url: a.url, date, img });
      }
      lists.push(...byLeague.values());
    }
    const out = [];
    // Our own story, pinned first in headlines and the ticker for two weeks after the lottery.
    if (Date.now() < Date.parse("2026-11-30T05:00:00Z")) out.push({ id: "news-tipoff-lottery-2027", league: "wnba",
      headline: "Toronto Tempo win the 2027 WNBA Draft Lottery; Houston picks No. 2. See the full order",
      url: "/draft-lottery", date: new Date("2026-11-16T01:30:00Z"), img: "" });
    // Pinned for two weeks after the 2027 schedule release (Dec 14, 2026).
    if (Date.now() < Date.parse("2026-12-29T06:00:00Z")) out.push({ id: "news-tipoff-schedule-videos-2027", league: "wnba",
      headline: "Watch all 15 WNBA teams' 2027 schedule release videos in one place",
      url: "/schedule-videos", date: new Date("2026-12-14T17:00:00Z"), img: "" });
    const longest = Math.max(0, ...lists.map((l) => l.length));
    for (let i = 0; i < longest; i++) for (const l of lists) if (l[i]) out.push(l[i]);
    return out;
  }

  // ---------- filtering ----------
  function gameText(g) {
    const parts = [g.title, g.subtitle, LEAGUES[g.league]?.name, LEAGUES[g.league]?.short, g.venue, g.city, g.note];
    for (const t of [g.home, g.away]) if (t) parts.push(t.name, t.short, t.abbr);
    for (const p of g.platforms) parts.push(p.name, p.raw);
    return norm(parts.filter(Boolean).join(" | "));
  }
  function matchesQuery(text, q) {
    if (!q) return true;
    return norm(q).split(/\s+/).filter(Boolean).every((tok) => text.includes(tok));
  }
  function passesFilters(g, { ignoreQuery = false } = {}) {
    if (state.league !== "all" && g.league !== state.league) return false;
    if (state.price !== "all") {
      const k = priceInfo(g.platforms).kind;
      if (state.price === "free" && k !== "free") return false;
      if (state.price === "paid" && k !== "paid") return false;
      if (state.price === "mine" && !canWatch(g)) return false;
    }
    if (!ignoreQuery && !matchesQuery(g._text || (g._text = gameText(g)), state.q)) return false;
    return true;
  }
  const teamText = (t) => norm(`${t.name} ${t.abbr || ""} ${LEAGUES[t.league].short} ${LEAGUES[t.league].name}`);
  const upcoming = (g) => g.state !== "post" || dayKey(g.date) === dayKey(new Date());
  const notability = (g) => (g.home.rank || g.away?.rank ? 2 : 0) + (g.platforms.some((p) => NATIONAL.has(p.id)) ? 1 : 0);

  // ---------- rendering: pieces ----------
  // ESPN publishes dark-background versions of team logos; use them so navy/black logos stay visible.
  const isLight = () => document.documentElement.dataset.theme !== "dark";
  const darkLogo = (url) => isLight() ? url : url.replace(/(\/i\/teamlogos\/[a-z]+\/)500\//, "$1500-dark/");
  // ESPN logos are 500×500 files; ask ESPN's resizer for a copy at the size we show (×2 for sharp phone screens).
  // A quick-pick logo drops from about 95 KB to about 9 KB.
  function sizedLogo(url, px) {
    const m = /^https:\/\/a\.espncdn\.com(\/i\/teamlogos\/[^?]+\.png)$/.exec(url || "");
    return m && px ? `https://a.espncdn.com/combiner/i?img=${m[1]}&w=${px}&h=${px}` : url;
  }
  /** size = how big the logo is shown, in CSS pixels; eager = load right away (above the fold). */
  function logoHTML(t, { size = 90, eager = false } = {}) {
    if (t?.logo) {
      const dark = darkLogo(t.logo), px = size * 2;
      const src = sizedLogo(dark, px), fb = dark !== t.logo ? sizedLogo(t.logo, px) : "";
      return `<img src="${esc(src)}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" data-initials="${esc(initials(t.name))}"${fb ? ` data-fallback="${esc(fb)}"` : ""}>`;
    }
    const c = /^#?[0-9a-f]{6}$/i.test(t?.color || "") ? `#${String(t.color).replace("#", "")}` : "#52525b";
    return `<div class="mono" aria-hidden="true" style="--mc:${c}">${esc(initials(t?.name))}</div>`;
  }
  // Swap broken logos for initials (one listener instead of inline handlers).
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName !== "IMG" || !img.dataset.initials) return;
    if (img.dataset.fallback) { img.src = img.dataset.fallback; delete img.dataset.fallback; return; }
    const m = document.createElement("div");
    m.className = "mono"; m.setAttribute("aria-hidden", "true"); m.textContent = img.dataset.initials;
    img.replaceWith(m);
  }, true);

  function platformTags(platforms, max = 3) {
    if (!platforms.length) return `<span class="ptag more">${state.region === "ca" ? "No Canadian broadcast listed" : "No broadcast listed yet"}</span>`;
    const shown = platforms.slice(0, max).map((p) => `<span class="ptag ${p.access}">${esc(p.name)}</span>`).join("");
    return shown + (platforms.length > max ? `<span class="ptag more">+${platforms.length - max}</span>` : "");
  }
  const tint = (c, pct = 40) => `color-mix(in srgb, ${c} ${pct}%, #141418)`;
  function artBackground(g) {
    if (!g.away) {
      return "background: var(--surface-2)"; // events: neutral field, no league colour
    }
    // Two flat fields of team colour: away on the left, home on the right (the ::before half, see
    // styles.css). Each colour is mixed into the dark base so same-colour logos stay visible.
    // Teams without a color in ESPN's data (often small schools) fall back to the league color, not gray.
    const fallback = (LEAGUES[g.league]?.color || "#3f3f46").slice(1);
    const a = hex(g.away.color, fallback), h = hex(g.home.color, fallback);
    return `--ta: ${tint(a)}; background: ${tint(h)}`;
  }
  function priceBadge(g) {
    const k = priceInfo(g.platforms).kind;
    if (k === "free") return `<span class="pill free">Free</span>`;
    if (includedForMe(g)) return `<span class="pill mine" title="Included in your services">${ICON.check}Yours</span>`;
    if (k === "paid") return `<span class="pill paid">Paid</span>`;
    return `<span class="pill tba">TBA</span>`;
  }
  const matchupLabel = (g) => (g.away ? `${g.away.name} ${g.neutral ? "vs." : "at"} ${g.home.name}` : g.title);

  /**
   * Showcase events: early-season neutral-site events like the Foundry Classic, Oui-Play or Ally Tipoff.
   * ESPN names these in the game's notes, but it uses the same field for small conference challenges
   * played on campus, so a game counts only if it's a named event, at a neutral site, with a Top 25 team.
   */
  const showcaseName = (g) => (g.league === "ncaa" && g.away && g.note && (g.home.rank || g.away.rank || SHOWCASE_EVENTS.has(eventBase(g.note))) ? g.note : "");
  const eventTag = (g, cls = "event-tag") => {
    const name = showcaseName(g);
    return name ? `<span class="${cls}">${ICON.trophy}${esc(name)}</span>` : "";
  };

  /** Team row in a dropdown: short name bold, mascot + league small underneath. */
  function sugNameHTML(t) {
    const split = t.short && t.name.startsWith(t.short + " ");
    const top = split ? t.short : t.name, mascot = split ? t.name.slice(t.short.length).trim() : "";
    return `<span class="sug-name"><b>${esc(top)}</b><small>${[mascot, LEAGUES[t.league].short].filter(Boolean).map(esc).join(" · ")}</small></span>`;
  }
  function cardHTML(g) {
    gameById.set(g.id, g);
    const lg = LEAGUES[g.league];
    const price = priceInfo(g.platforms).kind;
    const aria = `${matchupLabel(g)}. ${g.state === "pre" ? whenLabel(g) : g.statusText}. ${price === "free" ? "Free to watch" : includedForMe(g) ? "Included in your services" : price === "paid" ? "Subscription needed" : ""}`;
    // Flat scoreboard card: league + status on top, one row per team, time/event + channel underneath.
    const right = g.state === "in" ? `<span class="fc-live"><span class="live-badge">LIVE</span>${g.statusText ? `<span class="fc-clock">${esc(g.statusText)}</span>` : ""}</span>`
      : g.state === "post" ? esc(g.statusText || "Final")
      : esc(g.tba && !g.timeKnown ? whenLabel(g) : `${dayLabel(g.date, "short")} · ${timeLabel(g).replace(/\s+[A-Z]{2,5}$/, "")}`);
    let rows;
    if (g.away) {
      const done = g.state === "post";
      const row = (t, other) => {
        const showScore = g.state !== "pre" && t.score !== "";
        const win = done && t.winner, lose = done && other.winner;
        return `<div class="fc-row${win ? " win" : ""}${lose ? " lose" : ""}">${logoHTML(t, { size: 34 })}<span class="fc-nm">${t.rank ? `<span class="fc-rk">${t.rank}</span>` : ""}${esc(t.short || t.name)}</span><span class="fc-sc">${showScore ? esc(t.score) : ""}</span><span class="fc-win" aria-hidden="true"></span></div>`;
      };
      rows = row(g.away, g.home) + row(g.home, g.away);
    } else {
      rows = `<div class="fc-ev"><strong>${esc(g.title)}</strong>${g.subtitle ? `<small>${esc(g.subtitle)}</small>` : ""}</div>`;
    }
    // Balanced card: league + when, teams, event, player note, then channel and price pinned to the bottom.
    return `<button type="button" class="card fc" data-game="${esc(g.id)}" data-card-league="${esc(g.league)}" aria-label="${esc(aria)}">
      <div class="fc-top"><span class="fc-lg" style="--c:${lg.color}">${esc(lg.short)}</span><span class="fc-st">${right}</span></div>
      ${rows}
      ${showcaseName(g) ? `<div class="fc-evname">${esc(showcaseName(g))}</div>` : ""}
      ${hotLineHTML(g)}
      <div class="fc-foot"><div class="fc-ch">${platformTags(g.platforms, 1)}</div><span class="fc-price">${priceBadge(g)}</span></div>
    </button>`;
  }

  // ---------- Players to Watch (picked each morning by scripts/update_players.py) ----------
  const FLAME = '<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2s.5 3.5-1.8 6.2C9.5 10.8 8 12.3 8 15a5 5 0 0 0 10 0c0-2.3-1-3.9-2-5 0 0 .2 2.2-1.4 3.2.4-3.7-1.1-8.3-1.1-11.2zM12 22a7 7 0 0 1-7-7c0-3.9 2.3-6.1 3.8-7.7C10.4 5.6 11 4 11 2c4 2 8 6.9 8 13a7 7 0 0 1-7 7z"/></svg>';
  const HOT_PLAYERS = typeof PLAYERS !== "undefined" ? PLAYERS.players || [] : [];
  const hotByTeam = new Map();
  for (const p of HOT_PLAYERS) if (!hotByTeam.has(p.team)) hotByTeam.set(p.team, p);
  const headshot = (url, w) => (/^https:\/\/a\.espncdn\.com(\/i\/headshots\/[^?]+\.png)$/.test(url) ? `https://a.espncdn.com/combiner/i?img=${RegExp.$1}&w=${w}&h=${Math.round(w * 0.727)}` : url);
  /** The hot player in this game, if any (shown on upcoming and live game cards). */
  function hotFor(g) {
    if (!g.away || g.state === "post") return null;
    for (const t of [g.away, g.home]) { const p = t?.id && hotByTeam.get(`${g.league}:${t.id}`); if (p) return p; }
    return null;
  }
  function hotLineHTML(g) {
    const p = hotFor(g); if (!p) return "";
    return `<div class="hot-line" role="button" tabindex="0" data-player="${esc(p.id)}" aria-label="${esc(`${p.name}: ${p.why}. Open player card`)}">${FLAME}<img src="${esc(headshot(p.shot, 80))}" alt="" width="24" height="24" loading="lazy"><span><strong>Watch ${esc(p.short || p.name)}</strong> · ${esc(p.why)}</span></div>`;
  }
  /** Player card pop-up (opened from the "Watch [player]" line on a game card). */
  function openPlayer(id) {
    const p = HOT_PLAYERS.find((x) => x.id === id); if (!p) return;
    const tm = teamByKey.get(p.team), g = tm ? nextGameFor(p.team) : null;
    let next = "";
    if (g) {
      gameById.set(g.id, g);
      const home = `${g.league}:${g.home?.id}` === p.team, opp = home ? g.away : g.home;
      const when = g.state === "in" ? "Live now" : `${dayLabel(g.date)} · ${timeLabel(g)}`;
      const ch = g.platforms.length ? g.platforms.slice(0, 2).map((x) => x.name).join(", ") : "Channel TBA";
      const me = home ? g.home : g.away;
      const side = (t) => `<span class="pcn-team">${logoHTML(t, { size: 44 })}<b>${esc(t?.short || t?.name || "")}</b></span>`;
      next = `<div class="pc-next pcn"><small class="pcn-label">${g.state === "in" ? "Playing now" : "Next game"}</small>
        <div class="pcn-match">${side(me)}<span class="pcn-vs">${home ? "vs." : "at"}</span>${side(opp)}</div>
        <span class="pcn-when">${g.state === "in" ? '<span class="live-badge">LIVE</span> ' : ""}${esc(when)} · ${esc(ch)}</span>
        <button type="button" class="btn btn-primary" data-game="${esc(g.id)}">${ICON.play}Where to watch</button></div>`;
    }
    const POS = { G: "Guard", F: "Forward", C: "Center" };
    const pos = POS[p.pos] || p.pos || "";
    const stat = (label, val) => `<div><small>${label}</small><b>${val}</b></div>`;
    openModal(`<div class="pc pc-b" style="--tc:${hex(tm?.color)}">
        <div class="pcb-top">
          ${tm?.logo ? `<img class="pcb-mark" src="${esc(tm.logo)}" alt="" aria-hidden="true">` : ""}
          <img class="pcb-shot" src="${esc(headshot(p.shot, 440))}" alt="${esc(p.name)}" width="440" height="320">
          <div class="pcb-id">
            <div class="pcb-team">${tm ? esc(tm.short || tm.name) : ""}${pos ? ` · ${esc(pos)}` : ""}</div>
            <h2 id="modalTitle" class="pcb-name">${esc(p.name)}</h2>
            <span class="pcb-streak">${FLAME}${esc(p.tag)}${p.why ? ` · ${esc(p.why)}` : ""}</span>
          </div>
        </div>
        <div class="pcb-stats">${stat(`Points, last ${p.last} games`, p.avg.toFixed(1))}${stat("Best game", p.best)}${p.streak >= 2 ? stat("20-point games in a row", p.streak) : ""}</div>
        <div class="pc-body">
          ${next}
          ${tm ? `<div class="pc-actions">${favButton(p.team, tm.short || tm.name)}<button type="button" class="btn btn-ghost" data-team="${esc(p.team)}">Full schedule</button></div>` : ""}
        </div></div>`, `${p.name}: Next Game & Where to Watch`);
  }
  // The player line sits inside the game card's button, so catch it first.
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-player]"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); openPlayer(b.dataset.player);
  }, true);
  document.addEventListener("keydown", (e) => {
    const b = e.target.closest?.("[data-player]"); if (!b || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault(); e.stopPropagation(); openPlayer(b.dataset.player);
  }, true);
  function playersRowHTML() {
    const soon = Date.now() + 7 * 86400000;
    const list = HOT_PLAYERS.map((p) => ({ p, g: teamByKey.has(p.team) ? nextGameFor(p.team) : null }))
      .filter(({ p, g }) => g && g.date <= soon && (state.league === "all" || p.team.startsWith(state.league + ":")))
      .slice(0, 8);
    if (!list.length) return "";
    const cards = list.map(({ p, g }) => {
      gameById.set(g.id, g);
      const tm = teamByKey.get(p.team), home = `${g.league}:${g.home?.id}` === p.team, opp = home ? g.away : g.home;
      const when = g.state === "in" ? "Live now" : `${dayLabel(g.date)} · ${clock(g)}`;
      const ch = g.platforms.length ? g.platforms.slice(0, 2).map((x) => x.name).join(", ") : "Channel TBA";
      return `<button type="button" class="pw-card" data-game="${esc(g.id)}" aria-label="${esc(`${p.name}, ${tm?.name || ""}: ${p.why}. Next: ${home ? "vs." : "at"} ${opp?.short || opp?.name || ""}, ${when}, on ${ch}`)}">
        <span class="pw-top" style="--tc:${hex(tm?.color)}">${tm ? logoHTML(tm, { size: 30 }) : ""}<span class="pw-tag">${FLAME}${esc(p.tag)}</span><img class="pw-shot" src="${esc(headshot(p.shot, 280))}" alt="" width="280" height="204" loading="lazy"></span>
        <span class="pw-body"><b class="pw-name">${esc(p.name)}</b><span class="pw-team">${esc(tm?.short || tm?.name || "")}${p.pos ? ` · ${esc(p.pos)}` : ""}</span>
          <span class="pw-stat">${p.avg.toFixed(1)} PPG last ${p.last} · ${esc(p.why)}</span>
          <span class="pw-next">Next: <b>${home ? "vs." : "at"} ${esc(opp?.short || opp?.name || "")}</b><br>${esc(when)} · ${esc(ch)}</span></span></button>`;
    }).join("");
    return `<section class="pw-sec" aria-labelledby="pwTitle">${secHead("Players to Watch", "Hot right now · updated each morning").replace("<h2>", '<h2 id="pwTitle">')}<div class="pw-row">${cards}</div></section>`;
  }

  function secHead(title, sub = "", { color, live, action = "" } = {}) {
    return `<div class="sec-head"${color ? ` style="--c:${color}"` : ""}><h2>${live ? '<span class="live-badge">LIVE</span>' : ""}${esc(title)}</h2>${sub || action ? `<span class="sec-side">${sub ? `<span class="sub">${esc(sub)}</span>` : ""}${action}</span>` : ""}</div>`;
  }
  // Each game row is remembered by a short key so "See all" can list it in a pop-up.
  const rowLists = new Map();
  const rowKey = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function shelfHTML(title, games, sub = "", opts = {}) {
    if (!games.length) return "";
    const leagues = new Set(games.map((g) => g.league));
    const tag = leagues.size === 1 ? ` data-brand-league="${[...leagues][0]}"` : "";
    const key = rowKey(title);
    rowLists.set(key, { title, sub, games, color: opts.color });
    // "See all N" tells people the row has more than fits, and opens it as a list (easier than swiping).
    const action = games.length > 1
      ? `<button type="button" class="see-all" data-open-row="${esc(key)}" aria-label="See all ${games.length} ${esc(title)} games"><b>${games.length}</b> games <span aria-hidden="true">→</span></button>` : "";
    return `<div class="shelf-block"${tag}>${secHead(title, sub, { ...opts, action })}
      <div class="row">
        <button type="button" class="shelf-arrow prev" aria-label="Scroll ${esc(title)} left" data-scroll="-1">${ICON.left}</button>
        <div class="shelf">${games.map(cardHTML).join("")}</div>
        <button type="button" class="shelf-arrow next" aria-label="Scroll ${esc(title)} right" data-scroll="1">${ICON.right}</button>
      </div></div>`;
  }
  // ---------- My Teams ----------
  // Before anyone follows a team: "Who do you root for?" with one-tap picks (this week's top-ranked
  // college teams plus popular WNBA teams). After: a card per followed team with its next game.
  const WNBA_PICKS = ["wnba:5", "wnba:9", "wnba:17", "wnba:131935", "wnba:129689"]; // Fever, Liberty, Aces, Tempo, Valkyries
  function quickPickKeys() {
    const ranked = new Map();
    for (const g of state.games) {
      if (g.league !== "ncaa" || !g.away) continue;
      for (const tm of [g.home, g.away]) if (tm.rank && tm.id) ranked.set(`ncaa:${tm.id}`, tm.rank);
    }
    const college = [...ranked].sort((x, y) => x[1] - y[1]).slice(0, 7).map(([k]) => k);
    const wnba = state.region === "ca" ? ["wnba:131935", ...WNBA_PICKS.filter((k) => k !== "wnba:131935")] : WNBA_PICKS;
    return [...college, ...wnba].filter((k) => teamByKey.has(k) && !state.favs.has(k));
  }
  // Games for one followed team: this week's scoreboard plus, once loaded, the team's full season.
  function teamGames(key) {
    const isTeam = (g) => g.away && !g.tba && [g.away, g.home].some((tm) => tm.id && `${g.league}:${tm.id}` === key);
    const byId = new Map();
    for (const g of scheduleCache.get(key) || []) if (isTeam(g)) byId.set(g.id, g);
    for (const g of state.games) if (isTeam(g)) byId.set(g.id, g); // scoreboard copies are fresher (live scores)
    return [...byId.values()];
  }
  function nextGameFor(key) {
    const games = teamGames(key).filter((g) => g.state !== "post");
    return games.sort((x, y) => (x.state === "in" ? -1 : 0) - (y.state === "in" ? -1 : 0) || x.date - y.date)[0] || null;
  }
  function lastResultFor(key) {
    return teamGames(key).filter((g) => g.state === "post" && g.date <= Date.now()).sort((x, y) => y.date - x.date)[0] || null;
  }

  // Load the full season for each followed team (one request per team, once per visit) so the cards can
  // show last results and games beyond this week's scoreboard.
  const favSchedLoading = new Set();
  let favSchedDone = false;
  function ensureFavSchedules() {
    const keys = [...state.favs].filter((k) => teamByKey.has(k) && LEAGUES[teamByKey.get(k).league]?.espn && !scheduleCache.has(k) && !favSchedLoading.has(k));
    if (!keys.length) { if (!favSchedLoading.size && !favSchedDone) { favSchedDone = true; markNewSinceVisit(); } return; }
    for (const k of keys) {
      favSchedLoading.add(k);
      const tm = teamByKey.get(k);
      getJSON(`${ESPN}/${LEAGUES[tm.league].espn}/teams/${tm.espnId}/schedule`)
        .then((j) => scheduleCache.set(k, (j.events || []).map((e) => parseEspnEvent(e, tm.league)).filter(Boolean)))
        .catch(() => scheduleCache.set(k, []))
        .finally(() => {
          favSchedLoading.delete(k);
          if (!favSchedLoading.size) { favSchedDone = true; markNewSinceVisit(); if (state.view === "home") refreshMyTeams(); }
        });
    }
  }
  function refreshMyTeams() {
    refreshTeamsRow();
    const box = $(".myteams");
    if (!box) return;
    const fresh = document.createElement("div");
    fresh.innerHTML = myTeamsHTML();
    const next = fresh.firstElementChild;
    if (next) box.replaceWith(next);
  }

  // "New since your last visit": remember what each followed team's cards showed last time (on this device only).
  // When a result, a new game or a newly announced channel appears, that card gets a small amber dot for this visit.
  const newSinceVisit = new Map();
  function teamSignature(key) {
    const last = lastResultFor(key), next = nextGameFor(key);
    return { last: last?.id || "", next: next?.id || "", ch: next ? next.platforms.map((x) => x.id).sort().join(",") : "" };
  }
  function markNewSinceVisit() {
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem("fc-seen") || "{}") || {}; } catch { /* private mode */ }
    const now = {};
    for (const k of state.favs) {
      if (!teamByKey.has(k)) continue;
      const sig = teamSignature(k), old = seen[k];
      now[k] = sig;
      if (!old) continue; // first time we've seen this team: nothing to compare yet
      if (sig.last && sig.last !== old.last) newSinceVisit.set(k, "New result");
      else if (sig.next && sig.next !== old.next) newSinceVisit.set(k, "New game");
      else if (sig.ch && sig.ch !== old.ch && sig.next === old.next) newSinceVisit.set(k, "Channel added");
    }
    try { localStorage.setItem("fc-seen", JSON.stringify(now)); } catch { /* private mode */ }
  }

  function myTeamCardHTML(key) {
    const team = teamByKey.get(key);
    if (!team) return "";
    const g = nextGameFor(key), last = lastResultFor(key);
    const sideOf = (x) => (`${x.league}:${x.home.id}` === key ? "home" : "away");
    const oppOf = (x) => (sideOf(x) === "home" ? x.away : x.home);
    const vsOf = (x) => `${sideOf(x) === "home" || x.neutral ? "vs." : "at"} ${oppOf(x).short || oppOf(x).name}`;
    const soon = g && g.state === "pre" && g.date - Date.now() < 3 * 3600000;
    const recentFinal = last && (Date.now() - last.date < 20 * 3600000 || newSinceVisit.get(key) === "New result") && !(g && (g.state === "in" || soon));
    let line, attr;
    if (recentFinal) {
      // Just played: show the result, with the next game underneath.
      const me = last[sideOf(last)], opp = oppOf(last);
      const won = me.winner || (!opp.winner && Number(me.score) > Number(opp.score));
      const score = me.score !== "" && opp.score !== "" ? ` ${me.score}–${opp.score}` : "";
      const res = `Final: ${won ? "Won" : "Lost"}${score}`;
      const nextDay = g && g.date - Date.now() < 6 * 86400000 ? g.date.toLocaleDateString([], { weekday: "short" }) : g && dayLabel(g.date);
      const nextTxt = g ? `Next: ${nextDay} · ${clock(g)}` : "See the full schedule";
      line = `<span class="mt-when mt-final ${won ? "won" : "lost"}">${esc(res)}</span><span class="mt-vs">${esc(vsOf(last))}</span><span class="mt-ch">${esc(nextTxt)}</span>`;
      attr = `data-team="${esc(key)}" aria-label="${esc(`${team.name}: ${res}, ${vsOf(last)}. ${nextTxt}. Open schedule`)}"`;
      gameById.set(last.id, last);
    } else if (g) {
      const live = g.state === "in";
      const me = g[sideOf(g)], opp = oppOf(g);
      const when = live ? `Live now${me.score !== "" ? ` · ${me.score}–${opp.score}` : ""}` : `${dayLabel(g.date)} · ${clock(g)}`;
      const ch = g.platforms.length ? g.platforms.slice(0, 2).map((x) => x.name).join(", ") : "Channel TBA";
      line = `<span class="mt-when${live ? " is-live" : ""}">${esc(when)}</span><span class="mt-vs">${esc(vsOf(g))}</span><span class="mt-ch">${esc(ch)}</span>`;
      attr = `data-team="${esc(key)}" aria-label="${esc(`${team.name}: ${when}, ${vsOf(g)}, on ${ch}. Open schedule`)}"`;
      gameById.set(g.id, g);
    } else {
      line = `<span class="mt-when">No upcoming games</span><span class="mt-ch">See the full schedule</span>`;
      attr = `data-team="${esc(key)}" aria-label="${esc(`${team.name}: full schedule`)}"`;
    }
    const isNew = newSinceVisit.get(key);
    const newTag = isNew ? `<span class="mt-new" title="${esc(isNew)} since your last visit"><span class="sr-only">${esc(isNew)} since your last visit</span></span>` : "";
    const cal = (scheduleCache.get(key) || []).filter((x) => x.state !== "post" && canCalendar(x)).length;
    const calBtn = LEAGUES[team.league]?.espn ? `<button type="button" class="mt-cal" data-ics-team="${esc(key)}" aria-label="${esc(`Add ${team.name}'s season to my calendar`)}">${ICON.cal}<span>${cal ? `Add ${cal} games to calendar` : "Add season to calendar"}</span></button>` : "";
    return `<div class="mt-item"><button type="button" class="mt-card" data-team-key="${esc(key)}" ${attr} style="--tc:${hex(team.color)}">
        ${logoHTML(team, { size: 48, eager: true })}<span class="mt-info">${isNew ? `<em class="mt-new-label">${esc(isNew)}</em>` : ""}<b>${esc(team.short || team.name)}</b>${line}</span>${newTag}
      </button>${calBtn}</div>`;
  }
  // "Find your team": search every team and follow it right here, without leaving the page.
  function mtFinderHTML() {
    return `<div class="mt-find sched-find">
        <div class="sched-find-box">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <label class="sr-only" for="mtFind">Find a team to follow</label>
          <input id="mtFind" type="search" placeholder="Search for a team to follow…" autocomplete="off" spellcheck="false" enterkeyhint="go"
            role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="mtSuggest" />
        </div>
        <ul class="sched-suggest" id="mtSuggest" role="listbox" aria-label="Teams to follow" hidden></ul>
      </div>`;
  }
  function renderMtSuggest() {
    const box = $("#mtSuggest"), input = $("#mtFind");
    if (!box || !input) return;
    const q = input.value.trim();
    const nq = norm(q);
    const list = q ? state.teams
      .filter((tm) => !state.favs.has(tm.key) && matchesQuery(teamText(tm), q))
      .map((tm) => ({ tm, starts: norm(tm.name).startsWith(nq) || norm(tm.short || "").startsWith(nq) ? 1 : 0 }))
      .sort((a, b) => b.starts - a.starts || a.tm.name.length - b.tm.name.length || a.tm.name.localeCompare(b.tm.name))
      .slice(0, 6).map((x) => x.tm) : [];
    box.innerHTML = list.length
      ? list.map((tm, i) => `<li role="option" id="mts-${i}" class="sug" data-team="${esc(tm.key)}" aria-selected="${i === 0}" aria-label="${esc(tm.name)}: schedule">
          ${logoHTML(tm, { size: 32, eager: true })}${sugNameHTML(tm)}
          <span class="sug-n">Schedule</span></li>`).join("")
      : q ? `<li class="sug-empty" role="presentation">No team matches “${esc(q)}”</li>` : "";
    box.hidden = !q;
    input.setAttribute("aria-expanded", String(!!q && list.length > 0));
  }
  document.addEventListener("input", (e) => { if (e.target.id === "mtFind") renderMtSuggest(); });
  document.addEventListener("keydown", (e) => {
    if (e.target.id !== "mtFind") return;
    if (e.key === "Enter") { e.preventDefault(); $("#mtSuggest .sug")?.click(); }
    else if (e.key === "Escape") { e.target.value = ""; renderMtSuggest(); }
  });
  document.addEventListener("click", (e) => { if (!e.target.closest?.(".mt-find")) { const b = $("#mtSuggest"); if (b) b.hidden = true; } });
  // Picking a team from the search opens its schedule card (with Follow there), then clears the search.
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.("#mtSuggest [data-team]")) return;
    const f = $("#mtFind"); if (f) { f.value = ""; setTimeout(renderMtSuggest, 0); }
  });

  document.addEventListener("click", (e) => {
    const card = e.target.closest?.(".mt-card");
    if (card && newSinceVisit.delete(card.dataset.teamKey)) { card.querySelector(".mt-new")?.remove(); card.querySelector(".mt-new-label")?.remove(); }
  });

  function myTeamsHTML() {
    const favs = [...state.favs].filter((k) => teamByKey.has(k));
    const head = secHead("My Teams", favs.length ? plural(favs.length, "team") : "", { color: "var(--paid)" });
    const pickHTML = (k) => {
      const tm = teamByKey.get(k);
      return `<button type="button" class="mt-pick" data-team="${esc(k)}" aria-label="${esc(tm.name)}: schedule">${logoHTML(tm, { size: 32, eager: true })}<span>${esc(tm.short || tm.name)}</span></button>`;
    };
    if (favs.length) {
      // Once a team is followed the quick picks go away; "Add more teams" leads to the full list.
      return `<section class="myteams" aria-label="My Teams">${head}
        <div class="mt-row">${favs.map(myTeamCardHTML).join("")}
          <a class="mt-add" href="#teams">${ICON.star}<span>Follow more teams</span></a></div>${mtFinderHTML()}</section>`;
    }
    const picks = quickPickKeys().slice(0, 12);
    if (!picks.length) return "";
    return `<section class="myteams" aria-label="My Teams">${head}
      <p class="mt-dek">Your teams. Your games. Never miss a tip-off. Select your favorites and keep their upcoming matchups front and center.</p>
      ${mtFinderHTML()}
      <div class="mt-picks" role="group" aria-label="Popular teams to follow">${picks.map(pickHTML).join("")}<a class="mt-pick mt-more" href="#teams"><span>More teams</span> <span aria-hidden="true">→</span></a></div>
    </section>`;
  }

  // ---------- "next section" pill ----------
  // A small floating button names the next key section below the screen (My Teams, then Schedule)
  // and scrolls there when tapped. It hides once those sections are on screen or passed.
  // My Teams, the Schedule, then the two rows that follow the Schedule (whichever have games today).
  function nextTargets() {
    const list = [[$(".myteams"), "My Teams"], [$("#schedule"), "Schedule"]];
    let el = $("#schedule")?.nextElementSibling, n = 0;
    while (el && n < 2) {
      if (el.matches(".shelf-block")) { list.push([el, el.querySelector("h2")?.textContent.trim() || "More"]); n++; }
      el = el.nextElementSibling;
    }
    const guide = $("#guide");
    if (guide && !guide.hidden) list.push([guide, "How to watch"]);
    return list;
  }
  const pill = document.createElement("button");
  pill.type = "button"; pill.className = "next-pill"; pill.hidden = true; pill.setAttribute("aria-label", "Jump to the next game");
  document.body.append(pill);
  let pillTarget = null, pillScrollT = 0;
  function updatePill() {
    pillTarget = null;
    if (state.view === "home" && !state.q && $("#modal").hidden && scrollY > 150) {
      for (const [el, label] of nextTargets()) {
        if (el && el.getBoundingClientRect().top > innerHeight - 80) { pillTarget = el; pill.innerHTML = `<span aria-hidden="true">↓</span> ${esc(label)}`; pill.setAttribute("aria-label", `Jump to ${label}`); break; }
      }
    }
    pill.hidden = !pillTarget;
  }
  let pillRaf = 0;
  const queuePill = () => { if (!pillRaf) pillRaf = requestAnimationFrame(() => { pillRaf = 0; updatePill(); }); };
  addEventListener("scroll", () => {
    queuePill();
    if (matchMedia("(pointer: coarse)").matches) {
      pill.classList.add("is-scrolling");
      clearTimeout(pillScrollT); pillScrollT = setTimeout(() => pill.classList.remove("is-scrolling"), 500);
    }
  }, { passive: true });
  addEventListener("resize", queuePill);
  pill.addEventListener("click", () => {
    if (!pillTarget) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const down = pillTarget.getBoundingClientRect().top > 0;
    const head = innerWidth <= 760 && down ? 0 : ($("#topbar")?.offsetHeight || 0);
    const y = pillTarget.getBoundingClientRect().top + scrollY - head - 8;
    scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
  });

  // ---------- light sweep linking My Teams to their days ----------
  // An amber ray runs around a team's card and the Schedule days it plays: once when the Schedule
  // first comes into view, and whenever a card is hovered or focused. "Reduce motion" gets a still outline.
  function beam(keys) {
    const want = new Set(keys);
    const els = [
      ...$$(".mt-card").filter((c) => want.has(c.dataset.teamKey)),
      ...$$(".sched-day[data-teams]").filter((d) => d.dataset.teams.split(" ").some((k) => want.has(k))),
    ];
    for (const el of els) {
      el.classList.remove("beam"); void el.offsetWidth; // restart if already running
      el.classList.add("beam");
      clearTimeout(el._beamT);
      el._beamT = setTimeout(() => el.classList.remove("beam"), 3400);
    }
  }
  // A team you just followed gets the sweep as soon as you're back on the page (pop-up closed).
  const pendingBeam = new Set();
  function flushBeam() {
    if (!pendingBeam.size || state.view !== "home" || !$("#modal").hidden) return;
    const keys = [...pendingBeam]; pendingBeam.clear();
    setTimeout(() => beam(keys), 350);
  }
  let beamedOnce = false;
  const beamWatch = new IntersectionObserver((entries) => {
    if (beamedOnce || !entries.some((e) => e.isIntersecting) || !state.favs.size) return;
    beamedOnce = true; beamWatch.disconnect();
    beam([...state.favs]);
  }, { threshold: 0.4 });
  const watchSchedule = () => { const s = $("#schedule .sched-days"); if (s && !beamedOnce) { beamWatch.disconnect(); beamWatch.observe(s); } };
  for (const type of ["pointerenter", "focusin"]) {
    document.addEventListener(type, (e) => {
      const card = e.target.closest?.(".mt-card");
      if (card && (type === "focusin" || e.pointerType === "mouse")) beam([card.dataset.teamKey]);
    }, true);
  }

  function teamTileHTML(t) {
    teamByKey.set(t.key, t);
    const fav = state.favs.has(t.key) ? `<svg class="fav" viewBox="0 0 24 24" aria-label="My team"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>` : "";
    return `<button type="button" class="team-tile" data-team="${esc(t.key)}" style="--tc:${hex(t.color)}" aria-label="${esc(t.name)}: schedule and where to watch">
      ${fav}${logoHTML(t)}
      <span class="tname">${esc(t.name)}</span>
      <span class="tleague">${esc(LEAGUES[t.league].short)}</span>
    </button>`;
  }
  const legendHTML = () => `<div class="legend" aria-label="Price key">
    <span><i style="background:var(--free)"></i>Free · stream or antenna</span>
    <span><i style="background:var(--paid)"></i>Streaming subscription</span>
    <span><i style="background:var(--tv)"></i>Cable or live-TV service</span>
    ${hasServices() ? '<span><i style="background:var(--mine)"></i>Yours · in your services</span>' : '<button type="button" class="legend-cta" data-open-services>Pick your services to see what you can already watch →</button>'}
  </div>`;
  /** Banner over the games while the My services filter is on. */
  function mineBarHTML() {
    return `<div class="mine-bar">${ICON.tv}<p><strong>My Viewing Options:</strong> See the games you can watch with the services you already have.</p>
      <button type="button" class="btn btn-ghost" data-open-services>Edit</button></div>`;
  }
  const emptyHTML = (title, body) => `<div class="empty"><h3>${esc(title)}</h3><p>${esc(body)}</p></div>`;

  // ---------- home ----------
  /** Games you can still watch for free: not finished, at least one free option. */
  const freeGames = () => state.games
    .filter((g) => !g.tba && g.state !== "post" && priceInfo(g.platforms).kind === "free")
    .sort((a, b) => a.date - b.date);

  function renderStats() {
    // Today only: what's on today, and how much of it is free and still to come.
    const today = dayKey(new Date());
    const todays = state.games.filter((g) => !g.tba && dayKey(g.date) === today);
    const freeToday = todays.filter((g) => g.state !== "post" && priceInfo(g.platforms).kind === "free");
    const set = (k, v) => { const el = $(`[data-stat="${k}"]`); if (el) el.textContent = v; };
    set("games", state.loading ? "—" : todays.length.toLocaleString());
    set("free", state.loading ? "—" : freeToday.length.toLocaleString());
    set("platforms", regionPlatforms().length.toString());
    set("leagues", Object.keys(LEAGUES).length.toString());
  }

  // ----- New phone layout (preview behind ?new; phones only) -----
  const NM_MQ = matchMedia("(max-width: 640px)");
  const isNM = () => document.documentElement.classList.contains("nm") && NM_MQ.matches;
  let quick = ""; // not remembered between visits, so the page always opens on every game today
  let morePage = ""; // "" = the More list, "news" = headlines
  const QUICK = {
    live: { label: "Live", test: (g) => g.state === "in" },
    free: { label: "Free", test: (g) => g.state !== "post" && priceInfo(g.platforms).kind === "free" },
    top25: { label: "Top 25", test: (g) => !!(g.home?.rank || g.away?.rank) },
    mine: { label: "My Teams", test: (g) => playsIn(g, new Set(state.favs)) },
    svc: { label: "My Services", test: (g) => g.state !== "post" && canWatch(g) },
    tv: { label: "National TV", test: (g) => g.state !== "post" && g.platforms.some((p) => NATIONAL.has(p.id)) },
  };
  const quickPass = (g) => !isNM() || !quick || !QUICK[quick] || QUICK[quick].test(g);
  function setQuick(v) {
    quick = v || "";
    schedAll = false;
    refreshSchedule();
    syncBottomNav();
  }
  function quickBarHTML(dayGames) {
    const chip = (id) => {
      if (id === "mine" && !state.favs.size) return `<a class="nm-chip nm-mine" href="#teams"><span aria-hidden="true">★</span> My Teams</a>`;
      const n = dayGames.filter(QUICK[id].test).length, on = quick === id;
      return `<button type="button" class="nm-chip nm-${id}" data-quick="${id}" aria-pressed="${on}"${!n && !on ? " disabled" : ""}>${id === "mine" ? '<span aria-hidden="true">★</span> ' : ""}${QUICK[id].label} <em>${n}</em></button>`;
    };
    return `<div class="nm-quick" role="group" aria-label="Quick filters">${["free", "live", "top25", "mine", ...(hasServices() ? ["svc"] : []), "tv"].map(chip).join("")}${confSelectHTML()}<button type="button" class="nm-chip" data-share-open>${ICON.share}Share</button></div>`;
  }
  function nmTzHTML() {
    const t = new Date(staleAt || Date.now()).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return `<p class="nm-tz">Times in ${esc(tzName())} · Updated ${esc(t)}</p>`;
  }
  /** One promotion at most, inside today's list. Closing it keeps it closed on this device. */
  const promosClosed = () => { try { return JSON.parse(localStorage.getItem("fc-promo-x") || "[]"); } catch { return []; } };
  function nmPromoHTML() {
    const closed = promosClosed();
    const p = [
      ["players-era", "#featured/players-era", "Featured event", "Players Era Showcase", () => !!playersEraHTML()],
      ["wnba-2027", "#featured/wnba-2027", "Just released", "The 2027 WNBA schedule is out", () => !!wnba27BannerHTML()],
    ].find(([id, , , , on]) => !closed.includes(id) && on());
    return p ? `<div class="nm-promo"><a href="${p[1]}"><small>${p[2]}</small>${p[3]}</a><button type="button" data-promo-x="${p[0]}" aria-label="Close: ${p[3]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>` : "";
  }
  const NM_TAB = { home: "games", feature: "games", teams: "teams", platforms: "channels", more: "more" };
  function syncBottomNav() {
    const nav = $("#nmNav"); if (!nav) return;
    const here = state.q ? "search" : NM_TAB[state.view];
    for (const b of nav.querySelectorAll("[data-bn]")) b.dataset.bn === here ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
    const live = state.games.filter((g) => g.state === "in").length;
    const c = nav.querySelector(".nm-count"); c.textContent = live; c.hidden = !live;
    nav.querySelector('[data-bn="games"]').setAttribute("aria-label", live ? `Games, ${live} live now` : "Games");
    const lg = $("#nmLeague");
    lg.value = state.league;
    lg.parentElement.hidden = state.view === "more" || state.view === "feature";
  }
  const nmTop = () => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  function bottomNav(id) {
    if (id === "search") return void openSearch();
    if (state.q) { state.q = ""; $("#search").value = ""; const u = new URL(location.href); u.searchParams.delete("q"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); if (id === "games" && state.view === "home") render(); }
    $("#topbar").classList.remove("searching");
    const view = { games: "home", teams: "teams", channels: "platforms", more: "more" }[id];
    if (viewHash() !== (view === "home" ? "" : view)) { location.hash = "#" + view; return; }
    // Tapping the button you're already on goes back to the top; Games also returns to every game today.
    if (id === "games") {
      schedDay = dayKey(new Date()); schedAll = false; quick = ""; stripScroll = null;
      if (location.hash.startsWith("#season")) { state.league = "all"; setHash(""); }
      render();
    }
    nmTop();
  }
  function nmEdges(row) {
    if (!row) return;
    const set = () => { row.classList.toggle("at-start", row.scrollLeft <= 2); row.classList.toggle("at-end", row.scrollLeft + row.clientWidth >= row.scrollWidth - 2); };
    if (!row.dataset.edges) { row.dataset.edges = "1"; row.addEventListener("scroll", set, { passive: true }); }
    set();
  }
  function mountNM() {
    if (!document.documentElement.classList.contains("nm") || $("#nmNav")) return;
    const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const item = (id, label, d, extra = "") => `<button type="button" class="nm-bn" data-bn="${id}">${extra}${icon(d)}<span>${label}</span></button>`;
    document.body.insertAdjacentHTML("beforeend", `<nav class="nm-nav" id="nmNav" aria-label="Main">
      ${item("games", "Games", '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>', '<span class="nm-count" aria-hidden="true" hidden></span>')}
      ${item("teams", "Teams", '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>')}
      ${item("search", "Search", '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>')}
      ${item("channels", "Channels", '<rect x="3" y="5" width="18" height="12"/><path d="M8 21h8M12 17v4"/>')}
      ${item("more", "More", '<path d="M4 7h16M4 12h16M4 17h16"/>')}
    </nav>`);
    $(".masthead .brand").insertAdjacentHTML("afterend", `<div class="nm-league"><label class="sr-only" for="nmLeague">League</label><select id="nmLeague"><option value="all">All leagues</option>${Object.values(LEAGUES).map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join("")}</select></div>`);
    $("#nmLeague").addEventListener("change", (e) => {
      state.league = e.target.value; stripScroll = null; schedAll = false;
      if (location.hash.startsWith("#season")) setHash("");
      render(); window.scrollTo({ top: 0 });
    });
    addEventListener("hashchange", syncBottomNav);
    // Header slides away while scrolling down and comes back on the way up; the day tabs pin under it.
    const mh = $(".masthead");
    let lastY = scrollY, ticking = false;
    const setTop = () => document.documentElement.style.setProperty("--nm-top", (mh.classList.contains("nm-away") ? 0 : mh.offsetHeight) + "px");
    addEventListener("scroll", () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (!isNM()) { mh.classList.remove("nm-away"); return; }
        const y = scrollY, d = y - lastY;
        if (Math.abs(d) > 6) { mh.classList.toggle("nm-away", d > 0 && y > mh.offsetHeight + 40 && !mh.classList.contains("searching")); lastY = y; setTop(); }
      });
    }, { passive: true });
    new ResizeObserver(setTop).observe(mh);
    setTop();
    // Pull a pop-up down from its top to close it (the X does the same).
    const sheet = $(".modal-sheet");
    let y0 = 0, x0 = 0, dy = 0, pull = null; // pull: null = not decided yet, false = scrolling, true = dragging
    sheet.addEventListener("touchstart", (e) => { pull = !isNM() || e.touches.length > 1 || sheet.scrollTop > 0 || e.target.closest("input, textarea, select, iframe, video") ? false : null; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; }, { passive: true });
    sheet.addEventListener("touchmove", (e) => {
      if (pull === false) return;
      dy = e.touches[0].clientY - y0;
      if (pull === null) { const dx = Math.abs(e.touches[0].clientX - x0); if (Math.max(Math.abs(dy), dx) < 8) return; pull = dy > 0 && dy > dx; if (!pull) return; sheet.classList.add("is-dragging"); }
      if (e.cancelable) e.preventDefault();
      sheet.style.transform = `translateY(${Math.max(0, dy)}px)`;
    }, { passive: false });
    const drop = () => {
      if (pull !== true) return;
      pull = false; sheet.classList.remove("is-dragging");
      if (dy > 120) { // keep going the way the finger was moving, then close
        const token = ++closeToken, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        freeConf = "";
        sheet.style.transition = "transform .22s ease-in"; sheet.style.transform = "translateY(100%)";
        setTimeout(() => { sheet.style.removeProperty("transition"); if (token === closeToken) finishClose(); }, still ? 0 : 230);
        return;
      }
      sheet.style.transition = "transform .3s cubic-bezier(.32, .72, 0, 1)"; sheet.style.transform = "";
      setTimeout(() => sheet.style.removeProperty("transition"), 320);
    };
    sheet.addEventListener("touchend", drop); sheet.addEventListener("touchcancel", () => { dy = 0; drop(); });
    NM_MQ.addEventListener("change", () => { if (state.view === "more" && !isNM()) location.hash = "#home"; else render(); });
    syncBottomNav();
  }

  function renderHome() {
    const el = $("#view-home");
    if (state.loading) {
      el.innerHTML = `<div class="skel-feature" aria-busy="true" aria-label="Loading schedule"><div class="skel"></div><div class="skel"></div></div>
        ${secHead("Today")}<div class="skel-row">${'<div class="skel"></div>'.repeat(5)}</div>`;
      return;
    }

    const base = state.games.filter(upcoming).sort((a, b) => a.date - b.date);
    const filtered = base.filter((g) => passesFilters(g));
    let html = "";

    if (state.q) {
      const teams = state.teams.filter((t) => (state.league === "all" || t.league === state.league) && matchesQuery(teamText(t), state.q)).slice(0, 24);
      const plats = PLATFORMS.filter((p) => p.id !== "local" && matchesQuery(norm(p.name), state.q));
      const bits = [plural(filtered.length, "game"), teams.length && plural(teams.length, "team"), plats.length && plural(plats.length, "platform")].filter(Boolean);
      html += `<div class="page-head"><h2>“${esc(state.q)}”</h2><p class="dek">${esc(bits.join(" · "))}</p></div>`;
      // Games first, today at the top, as schedule rows; then later days; then teams and services.
      const today = dayKey(new Date());
      const listed = filtered.filter((g) => !g.tba && g.away);
      const todays = listed.filter((g) => dayKey(g.date) === today).sort(byPhase);
      const later = listed.filter((g) => dayKey(g.date) > today).sort((x, y) => x.date - y.date);
      const LATER_CAP = 40;
      if (listed.length) {
        html += secHead("Today", plural(todays.length, "game"));
        html += todays.length
          ? `<div class="sched-list">${todays.map(schedRowHTML).join("")}</div>`
          : `<div class="notice">No games matching “${esc(state.q)}” today.${later.length ? " Here's what's coming up." : ""}</div>`;
        if (later.length) {
          const days = new Map();
          for (const g of later.slice(0, LATER_CAP)) { const k = dayKey(g.date); if (!days.has(k)) days.set(k, []); days.get(k).push(g); }
          html += secHead("Coming up", later.length > LATER_CAP ? `Next ${LATER_CAP} of ${later.length} games` : plural(later.length, "game"));
          html += `<div class="sched-list">${[...days].map(([k, gs]) => `<h3 class="sched-dayhead">${esc(dayLabel(new Date(k), "long"))}</h3>${gs.map(schedRowHTML).join("")}`).join("")}</div>`;
        }
      }
      const announced = filtered.filter((g) => g.tba || !g.away);
      if (announced.length) html += `${secHead("Announced events")}<div class="grid" style="padding-top:12px">${announced.map(cardHTML).join("")}</div>`;
      if (teams.length) {
        html += `${secHead("Teams", "Tap for full schedule")}
          <div class="row"><div class="shelf teams-shelf">${teams.map(teamTileHTML).join("")}</div></div>`;
      }
      if (plats.length) html += `${secHead("Platforms")}<div class="grid plat-grid">${plats.map(platformCardHTML).join("")}</div>`;
      if (filtered.length) {
        // shown above
      } else if (!teams.length && !plats.length) {
        html += emptyHTML("No matches", "Try a team like “UConn”, “Liberty” or “Lunar Owls”, or a service like “ESPN+”.");
      } else {
        html += `<div class="notice">No games in the next ${DAYS_AHEAD} days match. Open a team above to see its full season schedule.</div>`;
      }
      el.innerHTML = html;
      return;
    }

    const real = filtered.filter((g) => !g.tba);
    const hero = pickHero(filtered);
    const nm = isNM();
    const w27HTML = wnba27BannerHTML();
    const pe = nm ? "" : playersEraHTML();
    const featureBlock = pe ? `<div id="nmPE">${pe}</div>` : hero ? featureHTML(hero, real) : "";
    // New phone layout: just the schedule. One promotion sits inside the list (nmPromoHTML).
    if (!nm) { html += w27HTML; html += featureBlock; }

    const lg = state.league !== "all" ? LEAGUES[state.league] : null;
    const seasonLg = state.league === "wnba" || state.league === "unrivaled" ? state.league : "";
    const soon = Date.now() + DAYS_AHEAD * 864e5;
    const inWindow = !!seasonLg && real.some((g) => g.league === seasonLg && g.date.getTime() < soon);
    if (lg && !real.length && !seasonLg) {
      html += `<div class="notice"><strong>${esc(lg.name)}:</strong> no games in the next ${DAYS_AHEAD} days. ${esc(lg.season)} Announced events and the usual channels are below.</div>`;
    }
    if (state.liveFailed) {
      html += `<div class="notice">Live schedules couldn't load right now. Showing announced events only. <button type="button" class="btn btn-ghost" data-retry>Try again</button></div>`;
    }
    if (!nm) html += legendHTML();

    const today = dayKey(new Date());
    if (!nm) html += shelfHTML("Live Now", real.filter((g) => g.state === "in"), "", { color: "var(--live)", live: true });
    // My Teams lives inside the Schedule (team chips under the search)
    schedGames = real.filter((g) => dayKey(g.date) >= today);
    if (lastNight) { const have = new Set(schedGames.map((g) => g.id)); schedGames = schedGames.concat(lastNight.filter((g) => !have.has(g.id) && passesFilters(g))); }
    { const have = new Set(schedGames.map((g) => g.id)); schedGames = schedGames.concat(pastGames.filter((g) => !have.has(g.id) && passesFilters(g))); }
    html += seasonLg && !inWindow ? seasonHTML(seasonLg) : scheduleHTML();
    if (seasonLg && inWindow) html += seasonHTML(seasonLg, { full: true });
    if (!nm) {
    html += shelfHTML("On National TV", real.filter((g) => g.state === "pre" && g.platforms.some((p) => NATIONAL.has(p.id))), "", { color: "var(--tv)" });
    html += shelfHTML("Top 25 Matchups", real.filter((g) => g.state === "pre" && g.home.rank && g.away?.rank), "Both teams ranked", { color: "var(--accent)" });
    if (state.price !== "paid") html += shelfHTML("Free to Watch", real.filter((g) => g.state === "pre" && priceInfo(g.platforms).kind === "free"), "No subscription needed", { color: "var(--free)" });
    html += newsSectionHTML();
    }
    // Everything else folds behind one "More to watch" button.
    const announced = filtered.filter((g) => g.tba);
    const LEAGUE_ORDER = ["unrivaled", "wnba", "upshot", "fiba", "ncaa"];
    const allAnnounced = LEAGUE_ORDER.flatMap((id) => announced.filter((g) => g.league === id));
    let more = "";
    more += shelfHTML("Ranked Teams in Action", real.filter((g) => g.state === "pre" && !!g.home.rank !== !!g.away?.rank), "One team in the Top 25");
    more += shelfHTML("Showcase Events", real.filter((g) => g.state !== "post" && showcaseName(g)), "Marquee neutral-site games", { color: "var(--event)" });
    more += shelfHTML("Coming Up", allAnnounced, "Announced seasons & events").replace('<div class="shelf-block"', '<div class="shelf-block" data-brand-league="mixed"');
    if (nm) { if (lg) html += shelfHTML("Coming Up", allAnnounced, "Announced seasons & events"); }
    else if (more) html += `<div class="more-watch"><button type="button" class="more-watch-btn" data-more-watch aria-expanded="false">More to watch <span aria-hidden="true">▾</span></button><div class="more-watch-body">${more}</div></div>`;

    if (lg) {
      const plats = leaguePlatformIds(lg).map((id) => platformById(id, state.region)).filter(Boolean)
        .filter((p) => priceFilterPlatform(p));
      if (plats.length) html += `${secHead(`Where ${lg.name} airs`, "Usual channels & services", { color: lg.color })}<div class="grid plat-grid">${plats.map(platformCardHTML).join("")}</div>`;
    }
    if (!filtered.length) html += state.price === "mine"
      ? emptyHTML("None of your services carry these games", "Add a service, try All leagues, or switch the filter back to All.")
      : emptyHTML("No games match these filters", "Try All leagues, or switch the price filter back to All.");
    el.innerHTML = html;
    alignStrip();
  }

  // ---------- Last night's finals: the Schedule's "Yesterday" tab and the ticker ----------
  // Loaded after the page appears (two small requests), so it never slows the first screen.
  let lastNight = null;            // null = not loaded yet; [] = loaded, no finals
  let lastNightLoading = false;
  function loadLastNight() {
    if (lastNight || lastNightLoading) return;
    lastNightLoading = true;
    const d = new Date(); d.setDate(d.getDate() - 1);
    const day = ymd(d);
    const jobs = ["ncaa", "wnba"].map((lg) =>
      getJSON(`${ESPN}/${LEAGUES[lg].espn}/scoreboard?dates=${day}&limit=300${lg === "ncaa" ? "&groups=50" : ""}`)
        .then((j) => (j.events || []).map((e) => parseEspnEvent(e, lg)).filter(Boolean))
        .catch(() => []));
    Promise.all(jobs).then((lists) => {
      lastNight = lists.flat().filter((g) => g.state === "post" && g.away);
      lastNightLoading = false;
      if (state.view === "home" && !state.q) {
        const have = new Set(schedGames.map((g) => g.id));
        schedGames = schedGames.concat(lastNight.filter((g) => !have.has(g.id) && passesFilters(g)));
        refreshSchedule();
      }
      renderTicker();
      refreshPE();
    });
  }
  // Swap in a fresh Players Era card (home or its own page) so yesterday's finals show once loaded.
  function refreshPE() {
    const card = document.querySelector("article.pe");
    if (!card) return;
    const html = playersEraHTML();
    if (html) card.outerHTML = html;
  }
  // ---------- Earlier results: the 6 days before yesterday, each loaded only when its tab is tapped ----------
  const PAST_DAYS = 7;                 // yesterday + 6 more
  const pastDays = new Map();          // dayKey -> "loading" | "done" | "error"
  let pastGames = [];
  const pastLeagues = () => ["ncaa", "wnba"].filter((lg) => (state.league === "all" || state.league === lg)
    && (state.games.some((g) => g.league === lg && !g.tba && g.away) || (lastNight || []).some((g) => g.league === lg)));
  function pastKeys() {
    if (!pastLeagues().length) return [];
    const out = [];
    for (let i = PAST_DAYS; i >= 2; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push(dayKey(d)); }
    return out;
  }
  function loadPastDay(k) {
    if (pastDays.get(k) === "loading" || pastDays.get(k) === "done") return;
    pastDays.set(k, "loading");
    const day = ymd(new Date(k));
    Promise.all(["ncaa", "wnba"].filter((lg) => state.games.some((g) => g.league === lg && g.away) || (lastNight || []).some((g) => g.league === lg)).map((lg) =>
      getJSON(`${ESPN}/${LEAGUES[lg].espn}/scoreboard?dates=${day}&limit=300${lg === "ncaa" ? "&groups=50" : ""}`)
        .then((j) => (j.events || []).map((e) => parseEspnEvent(e, lg)).filter(Boolean)))).then((lists) => {
      const have = new Set(pastGames.map((g) => g.id));
      pastGames = pastGames.concat(lists.flat().filter((g) => g.state === "post" && g.away && !have.has(g.id)));
      pastDays.set(k, "done");
    }).catch(() => pastDays.set(k, "error")).finally(() => {
      if (state.view !== "home" || state.q) return;
      const have = new Set(schedGames.map((g) => g.id));
      schedGames = schedGames.concat(pastGames.filter((g) => !have.has(g.id) && passesFilters(g)));
      refreshSchedule();
    });
  }
  // The day strip keeps its scroll position across refreshes; the first time it lines Today up
  // at the left with a sliver of Yesterday showing, so there's a hint that results sit to the left.
  let stripScroll = null, stripLead = -1;
  function alignStrip() {
    const s = $("#schedule .sched-days");
    if (!s) return;
    // Days added before Today (results loading in) shift everything: line Today up again.
    const tabs = [...s.querySelectorAll(".sched-day")], lead = tabs.findIndex((b) => b.dataset.schedDay === String(dayKey(new Date())));
    if (lead !== stripLead) { stripLead = lead; stripScroll = null; }
    if (stripScroll == null) {
      const today = s.querySelector(`[data-sched-day="${dayKey(new Date())}"]`) || s.querySelector('[aria-pressed="true"]');
      const prev = s.parentElement.querySelector(".sd-prev"); if (prev) prev.hidden = false;
      const room = prev ? prev.offsetWidth + 10 : 56;
      stripScroll = today ? Math.max(0, today.offsetLeft - s.offsetLeft - room) : 0;
    }
    s.scrollLeft = stripScroll;
    stripArrows(s);
  }
  function stripArrows(s) {
    const w = s.closest(".sd-wrap");
    if (!w) return;
    w.querySelector(".sd-prev").hidden = s.scrollLeft < 8;
    w.querySelector(".sd-next").hidden = s.scrollLeft + s.clientWidth > s.scrollWidth - 8;
  }
  document.addEventListener("scroll", (e) => { if (e.target.classList?.contains("sched-days")) { stripScroll = e.target.scrollLeft; stripArrows(e.target); } }, true);

  // What makes a result worth a spot: your team, an upset, a close finish, or a ranked team.
  function lastNightTag(g) {
    const a = g.away, h = g.home;
    const sa = Number(a.score), sh = Number(h.score);
    if (!Number.isFinite(sa) || !Number.isFinite(sh)) return null;
    const [w, l] = sa > sh ? [a, h] : [h, a];
    const mine = [a, h].some((tm) => state.favs.has(`${g.league}:${tm.id}`));
    const upset = l.rank && (!w.rank || w.rank > l.rank);
    const ot = /OT/i.test(g.statusText || "");
    const thriller = ot || Math.abs(sa - sh) <= 3;
    const ranked = a.rank || h.rank;
    if (mine) return { k: "you", label: "Your team", score: 4 };
    if (upset) return { k: "up", label: "Upset", score: 3 };
    if (thriller) return { k: "thr", label: ot ? "Thriller · OT" : "Thriller", score: 2 };
    if (ranked) return { k: "rk", label: "Top 25", score: 1 };
    return null;
  }
  // ---------- Latest headlines: the ticker's news, laid out to read ----------
  function ago(d) {
    const m = Math.round((Date.now() - d) / 60000);
    if (m < 60) return `${Math.max(1, m)}m ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h}h ago`;
    const days = Math.round(h / 24);
    return days === 1 ? "Yesterday" : `${days} days ago`;
  }
  const NEWS_LOGOS = { unrivaled: "assets/brand/unrivaled-logo.svg", upshot: "assets/upshot/upshot-league-logo.png" };
  function newsSectionHTML() {
    // Same order as the ticker: leagues take turns, newest first within each league.
    const list = (state.news || []).filter((n) => state.league === "all" || n.league === state.league).slice(0, 12);
    if (!list.length) return "";
    const src = (n) => { try { const h = new URL(n.url).hostname.replace(/^www\./, ""); return /espn/.test(h) ? "ESPN" : /unrivaled/.test(h) ? "Unrivaled" : /upshotleague/.test(h) ? "UpShot League" : h; } catch { return ""; } };
    const items = list.map((n) => {
      const lg = LEAGUES[n.league];
      // No photo: the league's own logo where we have it (Unrivaled), otherwise a tile in the league colour.
      const leagueLogo = NEWS_LOGOS[n.league];
      const thumb = n.img ? `<img src="${esc(n.img)}" alt="" width="240" height="135" loading="lazy" decoding="async">`
        : leagueLogo ? `<span class="nw-ph nw-logo" style="--c:${lg.color}"><img src="${leagueLogo}" alt="" width="64" height="64"></span>`
        : `<span class="nw-ph" style="--c:${lg.color}">${esc(lg.short)}</span>`;
      return `<a class="nw-item" href="${esc(n.url)}"${n.url.startsWith("/") ? "" : ' target="_blank" rel="noopener"'}>
          <span class="nw-thumb">${thumb}</span>
          <span class="nw-text"><span class="nw-tag" style="--c:${lg.color}">${esc(lg.short)}</span><b>${esc(n.headline)}</b><small>${esc([src(n), ago(n.date)].filter(Boolean).join(" · "))}</small></span>
        </a>`;
    }).join("");
    const leagues = [...new Set(list.map((n) => LEAGUES[n.league].short))].join(" · ");
    return `<section class="news-sec" id="headlines" aria-labelledby="newsTitle">
      ${secHead("Latest headlines", leagues).replace("<h2>", '<h2 id="newsTitle">')}
      <div class="nw-grid">${items}</div>
      ${list.length > 4 ? `<button type="button" class="nw-more" data-news-more aria-expanded="false">More headlines <span aria-hidden="true">→</span></button>` : ""}
    </section>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-news-more]");
    if (!b) return;
    const sec = b.closest(".news-sec"), open = !sec.classList.contains("open");
    sec.classList.toggle("open", open);
    b.setAttribute("aria-expanded", String(open));
    b.innerHTML = open ? 'Fewer headlines <span aria-hidden="true">↑</span>' : 'More headlines <span aria-hidden="true">→</span>';
  });

  // ---------- schedule (the TV listings) ----------
  // One day at a time, in tip-off order, each game on one row with its channels and price. Replaces the
  // stack of one-row-per-day shelves, so the whole week is a tab away instead of ten rows down.
  let schedGames = [];   // filtered games from today on, set by renderHome
  let schedDay = null;   // dayKey of the selected day (null = first day with games)
  let schedAll = false;  // show the whole day, not just the first SCHED_CAP games
  const SCHED_CAP = 20;
  const clock = (g) => (g.timeValid === false ? "TBA" : g.date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }));
  /** The one price mark a game gets in a list: Free, Yours (in the viewer's services) or Paid. */
  function priceTag(g) {
    if (g.state === "post") return "";
    const k = priceInfo(g.platforms).kind;
    if (k === "free") return `<span class="access free">Free</span>`;
    if (includedForMe(g)) return `<span class="access mine">${ICON.check}Yours</span>`;
    return k === "paid" ? `<span class="access paid">Paid</span>` : "";
  }
  function schedRowHTML(g) {
    gameById.set(g.id, g);
    const lg = LEAGUES[g.league];
    const showScore = g.state !== "pre";
    const won = (t) => g.state === "post" && t.winner;
    const team = (t, other) => `<span class="srow-team${g.state === "post" && other.winner ? " lost" : ""}${won(t) ? " won" : ""}">${logoHTML(t)}<span class="srow-name">${t.rank ? `<span class="rk">${t.rank}</span>` : ""}${esc(t.short || t.name)}</span>${showScore && t.score !== "" ? `<span class="sc">${esc(t.score)}${won(t) ? '<span class="sr-only">, winner</span>' : ""}</span>` : ""}</span>`;
    const ot = g.state === "post" && /(\d?OT)/i.exec(g.statusText || "");
    const time = g.state === "in" ? `<span class="live-badge">LIVE</span>` : g.state === "post" ? (ot ? `Final/${esc(ot[1].toUpperCase())}` : "Final") : esc(clock(g));
    const sub = g.state === "in" ? esc(g.statusText) : esc(lg.short);
    const mine = [g.away, g.home].some((t) => t?.id && state.favs.has(`${g.league}:${t.id}`));
    return `<button type="button" class="srow${g.state === "post" ? " is-final" : ""}${mine ? " is-mine" : ""}" data-game="${esc(g.id)}">
      <span class="srow-time">${time}<small style="--c:${lg.color}">${sub}</small></span>
      <span class="srow-match">${team(g.away, g.home)}${team(g.home, g.away)}${eventTag(g)}</span>
      <span class="srow-ch">${priceTag(g)}${platformTags(g.platforms, 3)}</span>
    </button>`;
  }
  // Finding a team: "Find a team" picks one or more teams (schedTeams). Their games get their own
  // tab listing every game in the next 10 days, and on each day's tab they're pinned to the top,
  // along with the viewer's starred teams, above everything else that's on.
  let schedTeams = [];      // team keys picked in "Find a team" (this visit only)
  let schedQuery = "";      // what's typed in the box
  let sugIndex = -1;        // highlighted suggestion
  const TEAM_TAB = "team";  // schedDay value for the picked teams' tab
  // Conference filter, like ESPN's schedule: "" = everything, "top25" = a ranked team plays, or a conference id.
  let schedConf = (() => { try { return localStorage.getItem("fc-conf") || ""; } catch { return ""; } })();
  const CONFERENCES = typeof ESPN_CONFERENCES !== "undefined" ? ESPN_CONFERENCES : [];
  const confLabel = (id) => (id === "top25" ? "Top 25" : CONFERENCES.find((c) => c.id === id)?.label || "");
  const inConf = (g, id = schedConf) => !id
    || (g.league === "ncaa" && g.away && (id === "top25" ? !!(g.home.rank || g.away.rank) : g.home.conf === id || g.away.conf === id));
  function confSelectHTML() {
    if (state.league !== "all" && state.league !== "ncaa") return "";
    const college = schedGames.filter((g) => g.league === "ncaa" && g.away);
    if (!college.length || !CONFERENCES.length) return "";
    const count = (id) => college.filter((g) => inConf(g, id)).length;
    const confs = CONFERENCES.map((c) => ({ ...c, n: count(c.id) })).filter((c) => c.n || c.id === schedConf);
    const opt = (value, label, n) => `<option value="${esc(value)}"${value === schedConf ? " selected" : ""}>${esc(label)}</option>`;
    return `<label class="sched-conf">
        <span class="sr-only">Filter the schedule by conference</span>
        <select id="schedConf">
          ${opt("", "All conferences")}
          ${opt("top25", "Top 25", count("top25"))}
          <optgroup label="Conferences">${confs.map((c) => opt(c.id, c.label, c.n)).join("")}</optgroup>
        </select>
      </label>`;
  }
  const gameTeamKey = (g, t) => (t?.id ? `${g.league}:${t.id}` : "");
  const playsIn = (g, keys) => keys.size > 0 && [g.away, g.home].some((t) => keys.has(gameTeamKey(g, t)));
  const teamName = (key) => teamByKey.get(key)?.name || key;
  const shortTeam = (key) => { const t = teamByKey.get(key); return t?.short || t?.name || key; };
  const listNames = (names) => (names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(" and "));
  const phaseOrder = { in: 0, pre: 1, post: 2 };
  // Live games first, then what's still to come in tip-off order; finished games drop to the end.
  // Live games: ranked matchups first (two ranked teams, then one, best ranking first), then by start time.
  const rankedCount = (g) => (g.home?.rank ? 1 : 0) + (g.away?.rank ? 1 : 0);
  const bestRank = (g) => Math.min(Number(g.home?.rank) || 99, Number(g.away?.rank) || 99);
  const liveRank = (a, b) => a.state !== "in" ? 0 : rankedCount(b) - rankedCount(a) || bestRank(a) - bestRank(b);
  const byPhase = (a, b) => phaseOrder[a.state] - phaseOrder[b.state] || liveRank(a, b) || a.date - b.date || notability(b) - notability(a);

  /** My Teams, inside the Schedule: followed teams as filter chips under the search. */
  function schedTeamsRowHTML() {
    const favs = [...state.favs].filter((k) => teamByKey.has(k));
    const solo = schedDay === TEAM_TAB && schedTeams.length === 1 ? schedTeams[0] : "";
    const chip = (k) => {
      const tm = teamByKey.get(k), g = nextGameFor(k);
      const when = g ? (g.state === "in" ? "Live now" : `${dayLabel(g.date)} · ${clock(g)}`) : "No games soon";
      return `<span class="st-item"><button type="button" class="st-chip" data-sched-only="${esc(k)}" aria-pressed="${solo === k}">${logoHTML(tm, { size: 32, eager: true })}<span><b>${esc(tm.short || tm.name)}</b><small>${esc(when)}</small></span></button><button type="button" class="st-x" data-unfollow="${esc(k)}" aria-label="Unfollow ${esc(tm.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button></span>`;
    };
    if (!favs.length) {
      const picks = inSeasonPicks(5);
      return `<div class="st-row st-empty" id="stRow"><span class="st-hint">${ICON.star}Follow your teams to see them here</span>${picks.map((k) => `<button type="button" class="st-chip st-pick" data-team="${esc(k)}">${logoHTML(teamByKey.get(k), { size: 32, eager: true })}<span><b>${esc(teamByKey.get(k).short)}</b></span></button>`).join("")}</div>`;
    }
    return `<div class="st-row" id="stRow" role="group" aria-label="My Teams"><button type="button" class="st-chip st-all" data-sched-only="" aria-pressed="${!solo}"><span><b>All games</b><small>Everyone</small></span></button>${favs.map(chip).join("")}<button type="button" class="st-chip st-add" data-st-follow>${ICON.star}<span><b>Follow</b><small>Add a team</small></span></button></div>`;
  }
  /** Teams to suggest: only from leagues playing in the next two weeks, mixed across leagues, ranked teams first. */
  function inSeasonPicks(n) {
    const soon = Date.now() + 14 * 86400000, byLeague = new Map();
    for (const g of state.games) {
      if (!g.away || g.date > soon || g.state === "post") continue;
      for (const t of [g.away, g.home]) {
        const k = t?.id ? `${g.league}:${t.id}` : "";
        if (!k || !teamByKey.has(k) || state.favs.has(k)) continue;
        if (!byLeague.has(g.league)) byLeague.set(g.league, new Map());
        const m = byLeague.get(g.league), cur = m.get(k) || { k, rank: 99, n: 0 };
        cur.n++; if (t.rank) cur.rank = Math.min(cur.rank, t.rank); m.set(k, cur);
      }
    }
    const lists = [...byLeague.values()].map((m) => [...m.values()].sort((a, b) => a.rank - b.rank || b.n - a.n))
      .sort((a, b) => b.length - a.length);
    const out = [];
    for (let i = 0; out.length < n && lists.some((l) => l[i]); i++) for (const l of lists) if (l[i] && out.length < n) out.push(l[i].k);
    return out;
  }
  function refreshTeamsRow() {
    const el = $("#stRow"); if (!el) return;
    const box = document.createElement("div"); box.innerHTML = schedTeamsRowHTML();
    const sx = el.scrollLeft, next = box.firstElementChild;
    el.replaceWith(next); next.scrollLeft = sx;
    stEdges();
  }
  /** Team row: arrows (computers) and edge fades show only when teams are hidden on that side. */
  function stEdges() {
    const row = $("#stRow"), wrap = row?.closest(".st-wrap"); if (!wrap) return;
    const left = row.scrollLeft > 4, right = row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
    wrap.classList.toggle("fade-l", left); wrap.classList.toggle("fade-r", right);
    const p = wrap.querySelector(".st-prev"), n = wrap.querySelector(".st-next");
    if (p) p.hidden = !left; if (n) n.hidden = !right;
  }
  document.addEventListener("scroll", (e) => { if (e.target.id === "stRow") stEdges(); }, true);
  addEventListener("resize", () => stEdges());
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-st-scroll]"); if (!a) return;
    const row = $("#stRow"); if (!row) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: Number(a.dataset.stScroll) * row.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sched-only]");
    if (b) {
      const k = b.dataset.schedOnly;
      if (k) { schedTeams = [k]; schedDay = TEAM_TAB; } else { schedTeams = []; schedDay = null; }
      schedAll = false;
      refreshSchedule();
      return;
    }
    const x = e.target.closest("[data-unfollow]");
    if (x) {
      const k = x.dataset.unfollow;
      state.favs.delete(k); pendingBeam.delete(k); saveFavs();
      if (schedTeams.includes(k)) { schedTeams = schedTeams.filter((t) => t !== k); if (!schedTeams.length && schedDay === TEAM_TAB) schedDay = null; }
      toast(`Unfollowed ${teamByKey.get(k)?.short || "team"}`);
      render();
      return;
    }
    if (e.target.closest("[data-st-follow]")) { const f = $("#schedFind"); f?.focus(); f?.scrollIntoView({ block: "center", behavior: "smooth" }); }
  });
  // ---------- Share games: a social image (1080×1350) and a copy-ready list ----------
  const SH_SHORT = { "Big Ten Network": "BTN", "CBS Sports Network": "CBSSN", "SEC Network": "SECN", "SEC Network+": "SECN+", "ACC Network": "ACCN",
    "Summit League Network": "Summit", "Patriot League Network": "Patriot", "Regional Sports Network": "RSN", "Scripps Sports": "Scripps",
    "WNBA League Pass": "League Pass", "Midco Sports Plus": "Midco+", "NEC Front Row": "NEC", "Courtside 1891": "Courtside", "BDG Sports Live": "BDG Live" };
  const shChanRaw = (n) => n.replace(/ Sports Live$/, " Live");
  const shChan = (g) => { const p = g.platforms[0]; return p ? (SH_SHORT[p.name] || shChanRaw(p.name)) : "TBA"; };
  const shTime = (g) => g.timeValid === false ? "TBA" : g.date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?([AP])M$/i, (_, x) => x.toLowerCase());
  const shZone = () => { try { return new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value || ""; } catch { return ""; } };
  const shDay = (d) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const shSep = (g) => (g.neutral ? "vs" : "@");
  const SH_PER = 8; // games per image
  let shSel = new Set(), shPreset = "ranked";

  function sharePool() {
    const end = Date.now() + 7 * 86400000;
    return state.games.filter((g) => !g.tba && g.away && g.state === "pre" && g.date <= end && (state.league === "all" || g.league === state.league))
      .sort((a, b) => a.date - b.date);
  }
  function sharePreset(key, pool) {
    const today = dayKey(new Date());
    const mine = (g) => [g.away, g.home].some((t) => t?.id && state.favs.has(`${g.league}:${t.id}`));
    const pick = {
      ranked: (g) => g.home.rank || g.away.rank,
      top25: (g) => g.home.rank && g.away.rank,
      mine,
      today: (g) => dayKey(g.date) === today,
    }[key] || (key.startsWith("ev:") ? (g) => g.note && eventBase(g.note) === key.slice(3) : () => false);
    return pool.filter(pick).slice(0, key.startsWith("ev:") ? 24 : SH_PER).map((g) => g.id);
  }
  /** Named events (tournaments, classics) with games in the share window, most games first. */
  function shEvents(pool) {
    const n = new Map();
    for (const g of pool) if (g.note) { const k = eventBase(g.note); n.set(k, (n.get(k) || 0) + 1); }
    return [...n].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
  }
  const shGames = () => sharePool().filter((g) => shSel.has(g.id));

  function shareText(games) {
    const tz = shZone();
    const rk = (t) => (t.rank ? `#${t.rank} ` : "");
    const lines = ["MUST-SEE WOMEN'S BASKETBALL"];
    if (tz) lines.push(`All times ${tz}`);
    let day = "";
    for (const g of games) {
      const d = shDay(g.date).toUpperCase();
      if (d !== day) { lines.push("", `📅 ${d}`); day = d; }
      lines.push(`${shTime(g)} · ${rk(g.away)}${g.away.short} ${shSep(g)} ${rk(g.home)}${g.home.short} (${shChan(g)})`);
    }
    lines.push("", "📺 Where to watch: thetipoffguide.com");
    return lines.join("\n");
  }

  const shImgCache = new Map();
  function shLoad(src) {
    if (!src) return Promise.resolve(null);
    if (!shImgCache.has(src)) shImgCache.set(src, new Promise((res) => {
      const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async";
      im.onload = () => res(im); im.onerror = () => res(null); im.src = src;
    }));
    return shImgCache.get(src);
  }
  /** Split games into images by the room they take: each day header and each game row use space. */
  const SH_ROOM = 830, SH_DAY = 62, SH_ROW = 84;
  function shHeight(games) {
    return new Set(games.map((g) => shDay(g.date))).size * SH_DAY + games.length * SH_ROW;
  }
  function shPages(games) {
    const fits = (list) => list.length <= SH_PER && shHeight(list) <= SH_ROOM;
    let n = 1;
    while (true) {
      // try splitting evenly into n images; add one more image until every image fits
      const per = Math.ceil(games.length / n), pages = [];
      for (let i = 0; i < games.length; i += per) pages.push(games.slice(i, i + per));
      if (pages.every(fits) || n >= games.length) return pages;
      n++;
    }
  }
  /** Draw one 1080×1350 image. */
  async function drawShare(games, page, total) {
    const W = 1080, H = 1350, P = 72;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    try { await Promise.all([document.fonts.load('800 112px "Bitter"'), document.fonts.load('800 32px "Bitter"'), document.fonts.load('700 30px "Inter"')]); } catch { /* fonts optional */ }
    const lg = (u) => (u || "").replace("/primary/D/", "/primary/L/");
    const [mark, ...logos] = await Promise.all([shLoad("/assets/brand/tipoff-wordmark.png"), ...games.flatMap((g) => [shLoad(lg(g.away.logo)), shLoad(lg(g.home.logo))])]);
    const C = { bg: "#ffffff", s1: "#f6f5f2", s2: "#ffffff", line: "#e4e2dc", text: "#16161a", muted: "#55555e", accent: "#c2410c", gold: "#c2410c" };
    const font = (w, s, fam = "Bitter", stretch = "normal") => { x.font = `${w} ${s}px "${fam}", "Helvetica Neue", Arial, sans-serif`; try { x.fontStretch = stretch; } catch { /* older browsers */ } };
    const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); };
    x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
    x.fillStyle = C.accent; x.fillRect(0, 0, W, 12); // brand bar
    // top: wordmark + time zone pill
    if (mark) {
      const h = 64, w = Math.round(mark.width * (h / mark.height)), m = document.createElement("canvas"); m.width = w * 2; m.height = h * 2;
      const mx = m.getContext("2d"); mx.drawImage(mark, 0, 0, m.width, m.height); mx.globalCompositeOperation = "source-in"; mx.fillStyle = C.text; mx.fillRect(0, 0, m.width, m.height);
      x.drawImage(m, P, 72, w, h);
    }
    const tz = shZone(), pill = `ALL TIMES ${tz}`.trim();
    font(800, 22); x.letterSpacing = "3px";
    const pw = x.measureText(pill).width + 48;
    x.strokeStyle = C.line; x.lineWidth = 2; rr(W - P - pw, 78, pw, 52, 0); x.stroke();
    x.fillStyle = C.muted; x.textBaseline = "middle"; x.textAlign = "center"; x.fillText(pill, W - P - pw / 2 + 1, 105);
    x.letterSpacing = "0px"; x.textAlign = "left";
    // headline: MUST-SEE HOOPS, with even space around the dash
    // Safari ignores fontStretch on canvas, so shrink the headline until it fits the width.
    let hs = 112;
    const headW = () => { font(900, hs, "Bitter", "condensed"); return ["MUST", "-", "SEE ", "HOOPS"].reduce((w, t) => w + x.measureText(t).width, 0) + 6; };
    while (headW() > W - P * 2 && hs > 60) hs -= 2;
    x.textBaseline = "alphabetic";
    let hx = P; const hy = 278;
    const part = (t, col, gap = 0) => { x.fillStyle = col; x.fillText(t, hx, hy); hx += x.measureText(t).width + gap; };
    part("MUST", C.text, 3); part("-", C.text, 3); part("SEE ", C.text); part("HOOPS", C.accent);
    font(500, 28, "Inter"); x.fillStyle = C.muted;
    const first = games[0].date, last = games[games.length - 1].date;
    const range = dayKey(first) === dayKey(last) ? shDay(first) : `${first.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${last.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    const evs = new Set(games.map((g) => (g.note ? eventBase(g.note) : "")));
    const lead = evs.size === 1 && [...evs][0] ? [...evs][0] : "Top women's basketball games";
    x.fillText(`${lead} · ${range}${total > 1 ? ` · ${page}/${total}` : ""}`, P, 330, W - P * 2);
    // games by day
    let y = 372, day = "", li = 0;
    font(800, 22); const badgeW = Math.min(200, Math.max(...games.map((g) => x.measureText(shChan(g)).width)) + 32);
    const rowH = 84, nameMax = W - P * 2 - 48 - 130 - 170;
    for (const g of games) {
      const d = shDay(g.date);
      if (d !== day) {
        day = d; y += 26;
        font(800, 24); x.letterSpacing = "3px"; x.fillStyle = C.accent; x.textBaseline = "middle";
        x.fillText(d.toUpperCase(), P, y + 12); x.letterSpacing = "0px"; y += 36;
      }
      x.fillStyle = C.s1; rr(P, y, W - P * 2, rowH - 10, 0); x.fill(); x.fillStyle = C.accent; x.fillRect(P, y, 6, rowH - 10);
      const cy = y + (rowH - 10) / 2;
      // fit names: full short names, then abbreviations, then a smaller size
      const label = (t, abbr) => (abbr ? t.abbr || t.short : t.short).toUpperCase();
      const teamW = (t, abbr, s) => { font(800, s, "Bitter", "semi-condensed"); let w = 46 + 12 + x.measureText(label(t, abbr)).width; if (t.rank) { font(800, 22); w += x.measureText(String(t.rank)).width + 8; } return w; };
      let abbr = false, size = 32;
      const total2 = () => teamW(g.away, abbr, size) + teamW(g.home, abbr, size) + 60;
      if (total2() > nameMax) abbr = true;
      while (total2() > nameMax && size > 24) size -= 2;
      let nx = P + 24;
      const team = (t, logo) => {
        if (logo) { const s = 46, r = Math.min(s / logo.width, s / logo.height); x.drawImage(logo, nx + (s - logo.width * r) / 2, cy - (logo.height * r) / 2, logo.width * r, logo.height * r); }
        nx += 46 + 12;
        if (t.rank) { font(800, 22); x.fillStyle = C.gold; x.fillText(String(t.rank), nx, cy - 6); nx += x.measureText(String(t.rank)).width + 8; }
        font(800, size, "Bitter", "semi-condensed"); x.fillStyle = C.text; x.fillText(label(t, abbr), nx, cy + 2); nx += x.measureText(label(t, abbr)).width;
      };
      x.textBaseline = "middle";
      team(g.away, logos[li * 2]);
      font(600, 22, "Inter"); x.fillStyle = C.muted; nx += 16; x.fillText(shSep(g), nx, cy + 1); nx += x.measureText(shSep(g)).width + 16;
      team(g.home, logos[li * 2 + 1]);
      // channel badge, then time to its left
      const ch = shChan(g);
      font(800, 22); const bw = badgeW; // one width per image so every time lines up
      x.fillStyle = C.s2; rr(W - P - 24 - bw, cy - 22, bw, 44, 0); x.fill(); x.strokeStyle = C.line; x.lineWidth = 2; x.stroke();
      x.fillStyle = C.text; x.textAlign = "center"; x.fillText(ch, W - P - 24 - bw / 2, cy + 1, bw - 16);
      font(700, 30, "Inter"); x.textAlign = "right"; x.fillText(shTime(g), W - P - 24 - bw - 24, cy + 1); x.textAlign = "left";
      y += rowH; li++;
    }
    // footer
    x.fillStyle = C.line; x.fillRect(P, H - 120, W - P * 2, 2);
    x.textBaseline = "middle"; font(600, 26, "Inter"); x.fillStyle = C.muted; x.fillText("Where to watch every game", P, H - 70);
    font(700, 26, "Inter"); x.fillStyle = C.text; x.textAlign = "right"; x.fillText("thetipoffguide.com", W - P, H - 70); x.textAlign = "left";
    return c;
  }

  let shToken = 0, shCanvases = [];
  async function renderSharePreview() {
    const box = $("#shPreview"); if (!box) return;
    const games = shGames(), token = ++shToken;
    $("#shCount").textContent = `${games.length} game${games.length === 1 ? "" : "s"}${shPages(games).length > 1 ? ` · ${shPages(games).length} images` : ""}`;
    const txt = shareText(games), ta = $("#shText"); ta.value = games.length ? txt : ""; shFit();
    const n = txt.length; $("#shChars").textContent = games.length ? `${n} characters${n > 500 ? " · over Threads' 500 limit" : ""}` : "";
    $$("[data-sh-act]").forEach((b) => { b.disabled = !games.length; });
    if (!games.length) { shCanvases = []; box.innerHTML = `<p class="sh-empty">Pick games below to build your image.</p>`; return; }
    box.classList.add("is-busy");
    const pages = shPages(games);
    const canvases = await Promise.all(pages.map((p, i) => drawShare(p, i + 1, pages.length)));
    if (token !== shToken) return;
    shCanvases = canvases;
    box.classList.remove("is-busy");
    box.innerHTML = canvases.map((cv, i) => `<img src="${cv.toDataURL("image/png")}" alt="Share image ${i + 1} of ${canvases.length}: must-see women's basketball games" width="1080" height="1350">`).join("");
  }
  function shFit() { const ta = $("#shText"); if (!ta || !ta.offsetParent) return; ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 2 + "px"; }
  document.addEventListener("toggle", (e) => { if (e.target.classList?.contains("sh-textbox")) shFit(); }, true);
  function shareListHTML() {
    const pool = sharePool();
    if (!pool.length) return `<p class="sh-empty">No upcoming games this week.</p>`;
    let html = "", day = "";
    for (const g of pool) {
      const d = dayLabel(g.date);
      if (d !== day) { html += `<li class="sh-day">${esc(d)}</li>`; day = d; }
      const rk = (t) => (t.rank ? `<span class="rk">${t.rank}</span>` : "");
      html += `<li><label class="sh-g"><input type="checkbox" data-sh-game="${esc(g.id)}"${shSel.has(g.id) ? " checked" : ""}>
        <span class="sh-m">${rk(g.away)}${esc(g.away.short)} <i>${shSep(g)}</i> ${rk(g.home)}${esc(g.home.short)}</span>
        <span class="sh-w">${esc(shTime(g))} · ${esc(shChan(g))}</span></label></li>`;
    }
    return `<ul class="sh-list">${html}</ul>`;
  }
  function openShare() {
    const pool = sharePool();
    shPreset = state.favs.size && !pool.some((g) => g.home.rank || g.away.rank) ? "mine" : "ranked";
    shSel = new Set(sharePreset(shPreset, pool));
    const opt = (k, label) => `<option value="${k}"${shPreset === k ? " selected" : ""}>${label}</option>`;
    const picker = `<label class="sched-conf sh-pick"><span class="sr-only">Choose which games to share</span><select id="shPreset">
      ${opt("ranked", "Ranked teams")}${opt("top25", "Top 25 vs Top 25")}${state.favs.size ? opt("mine", "My teams") : ""}${opt("today", "Today")}${shEvents(pool).length ? `<optgroup label="Events">${shEvents(pool).map((n) => opt(`ev:${esc(n)}`, esc(n))).join("")}</optgroup>` : ""}<option value="custom"${shPreset === "custom" ? " selected" : ""} hidden>Custom selection</option>
    </select></label>`;
    openModal(`<div class="sh">
      <h2 id="modalTitle" class="sh-title">Share games</h2>
      <p class="sh-sub">Make an image or a ready-to-paste list for Threads, Instagram or X.</p>
      <div class="sh-preview" id="shPreview"></div>
      <div class="sh-actions">
        <button type="button" class="btn btn-primary" data-sh-act="share">${ICON.share}Share image</button>
        <button type="button" class="btn btn-ghost" data-sh-act="save">Save image</button>
        <button type="button" class="btn btn-ghost" data-sh-act="copy">Copy text</button>
      </div>
      <div class="sh-textbox" id="shTextBox" hidden><textarea id="shText" rows="8" readonly aria-label="Text to share"></textarea><small id="shChars"></small></div>
      ${picker}
      <p class="sh-count"><span id="shCount" aria-live="polite"></span> · <button type="button" class="sh-clear" data-sh-clear>Clear</button></p>
      <div id="shList">${shareListHTML()}</div>
    </div>`, "Share Women's Basketball Games");
    renderSharePreview();
  }
  const shFile = (cv, i) => new Promise((res) => cv.toBlob((b) => res(new File([b], `the-tip-off-must-see-${i + 1}.png`, { type: "image/png" })), "image/png"));
  async function shareAction(kind) {
    const games = shGames(); if (!games.length) return;
    if (kind === "copy") {
      const box = $("#shTextBox"); box.hidden = false; shFit(); box.scrollIntoView({ block: "nearest", behavior: "smooth" });
      try { await navigator.clipboard.writeText(shareText(games)); toast("Copied. Paste it into your post"); }
      catch { $("#shText").select(); toast("Select the text and copy it"); }
      return;
    }
    if (!shCanvases.length) await renderSharePreview();
    const files = await Promise.all(shCanvases.map(shFile));
    if (kind === "share" && navigator.canShare?.({ files })) {
      try { await navigator.share({ files }); } catch { /* cancelled */ } // files only: Instagram, Threads and X hide when text is attached
      return;
    }
    files.forEach((f) => { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    toast(files.length > 1 ? `Saved ${files.length} images` : "Image saved");
  }
  let shTimer = 0;
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-share-open]")) return openShare();
    if (e.target.closest("[data-sh-clear]")) { shPreset = "custom"; shSel.clear(); $("#shPreset").value = "custom"; $("#shList").innerHTML = shareListHTML(); return renderSharePreview(); }
    const act = e.target.closest("[data-sh-act]");
    if (act) shareAction(act.dataset.shAct);
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "shPreset") {
      shPreset = e.target.value;
      shSel = new Set(sharePreset(shPreset, sharePool()));
      $("#shList").innerHTML = shareListHTML();
      return renderSharePreview();
    }
    const cb = e.target.closest?.("[data-sh-game]"); if (!cb) return;
    cb.checked ? shSel.add(cb.dataset.shGame) : shSel.delete(cb.dataset.shGame);
    shPreset = "custom"; $("#shPreset").value = "custom";
    clearTimeout(shTimer); shTimer = setTimeout(renderSharePreview, 150);
  });

  function scheduleHTML() {
    if (!schedGames.some((g) => g.away)) return "";
    if (isNM()) return `<section class="sched-sec nm-sched" id="schedule" aria-labelledby="schedTitle">
      <h2 class="sr-only" id="schedTitle">Schedule</h2>
      <div id="schedBody">${schedBodyHTML()}</div>
    </section>`;
    return `<section class="sched-sec" id="schedule" aria-labelledby="schedTitle">
      ${secHead("Schedule", `Times in ${tzName()}`, { action: `${confSelectHTML() ? "" : schedFreeLinkHTML()}<button type="button" class="sh-open" data-share-open>${ICON.share}Share games</button>` }).replace("<h2>", '<h2 id="schedTitle">')}
      <div class="sched-tools">
      <div class="sched-find">
        <div class="sched-find-box">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <label class="sr-only" for="schedFind">Search the schedule for a team</label>
          <input id="schedFind" type="search" placeholder="Search the schedule for a team, like Oklahoma…" autocomplete="off" spellcheck="false" enterkeyhint="search"
            role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="schedSuggest" value="${esc(schedQuery)}" />
        </div>
        <ul class="sched-suggest" id="schedSuggest" role="listbox" aria-label="Teams" hidden></ul>
      </div>
      ${confSelectHTML() ? `<div class="sched-cf">${confSelectHTML()}<span id="schedFreeBox">${schedFreeBoxHTML()}</span></div>` : ""}
      </div>
      <div class="st-wrap">${schedTeamsRowHTML()}
        <button type="button" class="st-arrow st-prev" data-st-scroll="-1" aria-label="Show earlier teams" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
        <button type="button" class="st-arrow st-next" data-st-scroll="1" aria-label="Show more teams" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
      </div>
      <div id="schedBody">${schedBodyHTML()}</div>
    </section>`;
  }

  // "2 free today →" in the Schedule header (replaces the old stats band): today's games still to
  // come that are free to watch, in the league being viewed. Opens the Free to Watch list.
  function schedFreeLinkHTML() {
    const today = dayKey(new Date());
    const n = state.games.filter((g) => !g.tba && g.state !== "post" && dayKey(g.date) === today
      && (state.league === "all" || g.league === state.league) && priceInfo(g.platforms).kind === "free").length;
    if (!n) return "";
    return `<button type="button" class="sched-free" data-free-league="${state.league === "all" ? "all" : esc(state.league)}" aria-label="${n} ${n === 1 ? "game" : "games"} free to watch today. See them">${n} free<span class="sf-long"> today</span> <span aria-hidden="true">→</span></button>`;
  }

  // Free box beside the conference dropdown: today's free games still to come for the conference
  // picked (or all). Taps open the Free to Watch list narrowed to that conference.
  function schedFreeBoxHTML() {
    const today = dayKey(new Date());
    const n = state.games.filter((g) => !g.tba && g.state !== "post" && dayKey(g.date) === today
      && (state.league === "all" || g.league === state.league) && inConf(g) && priceInfo(g.platforms).kind === "free").length;
    const who = schedConf ? `${confLabel(schedConf)} ` : "";
    if (!n) return `<span class="sched-free is-none" role="status">No free<span class="sf-long"> today</span></span>`;
    return `<button type="button" class="sched-free" data-free-conf="${esc(schedConf)}" aria-label="${n} ${who}${n === 1 ? "game" : "games"} free to watch today. See them">${n} free<span class="sf-long"> today</span> <span aria-hidden="true">→</span></button>`;
  }

  function schedBodyHTML() {
    const pool = schedGames.filter((g) => inConf(g));
    const byDay = new Map();
    for (const g of pool) {
      if (!g.away) continue;
      const k = dayKey(g.date);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(g);
    }
    const pastK = pastKeys().filter((k) => pastDays.get(k) !== "done" || byDay.has(k));
    const days = [...new Set([...byDay.keys(), ...pastK])].sort((a, b) => a - b);
    const todayK = dayKey(new Date());
    const picked = new Set(schedTeams);
    const lead = new Set([...schedTeams, ...state.favs]); // whose games go first on each day
    if (schedDay === TEAM_TAB && !picked.size) schedDay = null;
    if (schedDay !== TEAM_TAB && !byDay.has(schedDay) && !pastK.includes(schedDay)) { schedDay = days.find((d) => d >= todayK) ?? days[0]; schedAll = false; }
    if (!byDay.size && schedDay !== TEAM_TAB) {
      return `<div class="notice sched-empty">No ${esc(confLabel(schedConf))} games in the next ${DAYS_AHEAD} days${state.price !== "all" ? " with these filters" : ""}. <button type="button" class="inline-link" data-sched-conf-clear>Show all conferences</button></div>`;
    }

    // Tabs: the picked teams' tab first, then one per day, dotted where lead teams play.
    const teamGames = picked.size ? pool.filter((g) => g.away && playsIn(g, picked)).sort((a, b) => a.date - b.date) : [];
    const teamLabel = schedTeams.length === 1 ? shortTeam(schedTeams[0]) : `${schedTeams.length} teams`;
    const chipMode = schedTeams.length === 1 && state.favs.has(schedTeams[0]); // shown by its chip under the search
    let tabs = picked.size && !chipMode
      ? `<button type="button" class="sched-day sched-day-team" data-sched-day="${TEAM_TAB}" aria-pressed="${schedDay === TEAM_TAB}"><b>${esc(teamLabel)}</b><span>All games · ${teamGames.length}</span></button>` : "";
    tabs += days.map((k) => {
      const d = new Date(k);
      if (!byDay.has(k)) {
        const name = d.toLocaleDateString(undefined, { weekday: "short" }), date = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
        return `<button type="button" class="sched-day is-past" data-sched-day="${k}" aria-pressed="${k === schedDay}" aria-label="${esc(`${dayLabel(d, "long")} results`)}"><b>${esc(name)}</b><span>${esc(date)} · Results</span></button>`;
      }
      const label = dayLabel(d);
      const name = label === "Today" || label === "Tomorrow" || label === "Yesterday" ? label : d.toLocaleDateString(undefined, { weekday: "short" });
      const date = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const dot = byDay.get(k).some((g) => playsIn(g, lead));
      const favsHere = [...state.favs].filter((f) => byDay.get(k).some((g) => playsIn(g, new Set([f])))).join(" ");
      return `<button type="button" class="sched-day${dot ? " has-dot" : ""}${k < todayK ? " is-past" : ""}" data-sched-day="${k}"${favsHere ? ` data-teams="${esc(favsHere)}"` : ""} aria-pressed="${k === schedDay}"${dot ? ` aria-label="${esc(`${label}, ${date}, ${byDay.get(k).length} games, includes your teams`)}"` : ""}><b>${esc(name)}</b><span>${esc(date)} · ${byDay.get(k).length}</span></button>`;
    }).join("");

    // Chips for the picked teams, each removable.
    const chips = schedTeams.length && !chipMode ? `<div class="sched-picks" aria-label="Teams you picked">${schedTeams.map((k) =>
      `<button type="button" class="pick-chip" data-sched-remove="${esc(k)}" aria-label="Remove ${esc(teamName(k))}">${logoHTML(teamByKey.get(k))}${esc(shortTeam(k))}<svg class="pick-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button>`).join("")}
      <button type="button" class="pick-clear" data-sched-clear>Clear</button>${schedTeams.filter((k) => !state.favs.has(k)).map((k) => favButton(k, shortTeam(k))).join("")}</div>` : "";

    let body;
    if (schedDay === TEAM_TAB) {
      const names = listNames(schedTeams.map(shortTeam));
      const stars = ""; // Follow now sits beside the searched team, right under the search
      const season = schedTeams.length === 1 ? `<button type="button" class="btn btn-ghost" data-team="${esc(schedTeams[0])}">Full season schedule</button>` : "";
      const answers = schedTeams.slice(0, 3).map(teamTodayHTML).join("");
      const head = `${answers}<div class="sched-team-head">
          <p><strong>${esc(names)}</strong>${schedConf ? ` <span class="sched-conf-note">(${esc(confLabel(schedConf))} games only)</span>` : ""}: ${teamGames.length ? `${plural(teamGames.length, "game")} in the next ${DAYS_AHEAD} days` : `no games in the next ${DAYS_AHEAD} days${state.price !== "all" || state.league !== "all" ? " with these filters" : ""}`}</p>
          <div class="sched-team-actions">${stars}${season}</div>
        </div>`;
      const groups = new Map();
      for (const g of teamGames) { const k = dayKey(g.date); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(g); }
      const list = [...groups].map(([k, gs]) => `<h3 class="sched-dayhead">${esc(dayLabel(new Date(k), "long"))}</h3>${gs.map(schedRowHTML).join("")}`).join("");
      body = head + `<div class="sched-list">${list}</div>`;
    } else if (!byDay.has(schedDay)) {
      const st = pastDays.get(schedDay);
      if (!st) loadPastDay(schedDay);
      const label = dayLabel(new Date(schedDay), "long");
      body = st === "error"
        ? `<div class="notice sched-empty">Couldn't load the results for ${esc(label)}. <button type="button" class="inline-link" data-past-retry="${schedDay}">Try again</button></div>`
        : st === "done"
          ? `<div class="notice sched-empty">No ${schedConf ? `${esc(confLabel(schedConf))} ` : ""}games were played on ${esc(label)}${state.price !== "all" ? " with these filters" : ""}.</div>`
          : `<div class="sched-list" aria-busy="true" aria-label="Loading results">${'<div class="srow-skel"><i></i><i></i><i></i></div>'.repeat(4)}</div>`;
    } else {
      const dayAll = byDay.get(schedDay).sort(byPhase);
      const all = dayAll.filter(quickPass);
      const mine = quick && isNM() ? [] : all.filter((g) => playsIn(g, lead));
      const rest = all.filter((g) => !playsIn(g, lead));
      const shown = schedAll || (quick && isNM()) ? rest : rest.slice(0, SCHED_CAP);
      const whose = schedTeams.length && state.favs.size ? "Your teams" : schedTeams.length ? listNames(schedTeams.map(shortTeam)) : "Your teams";
      const promo = isNM() && !quick && schedDay === todayK ? nmPromoHTML() : "";
      const promoAt = Math.min(4, mine.length + shown.length);
      let drawn = 0;
      const rowOf = (g) => schedRowHTML(g) + (++drawn === promoAt ? promo : "");
      const list = mine.length
        ? `<p class="sched-group">${esc(whose)}</p>${mine.map(rowOf).join("")}<p class="sched-group">All games</p>${shown.map(rowOf).join("")}`
        : shown.map(rowOf).join("");
      const more = rest.length > shown.length
        ? `<button type="button" class="btn btn-ghost sched-more" data-sched-all>Show all ${all.length} games ${(() => { const d = dayLabel(new Date(schedDay), "long"); return d === "Today" || d === "Tomorrow" || d === "Yesterday" ? d.toLowerCase() : `on ${esc(d)}`; })()}</button>` : "";
      const none = !all.length && quick && isNM()
        ? `<div class="notice sched-empty">No ${esc({ mine: "games for your teams", svc: "games on your services", tv: "national TV games", top25: "Top 25 games" }[quick] || `${QUICK[quick].label.toLowerCase()} games`)} ${(() => { const d = dayLabel(new Date(schedDay), "long"); return d === "Today" || d === "Tomorrow" ? d.toLowerCase() : `on ${esc(d)}`; })()}. <button type="button" class="inline-link" data-quick="">Show all games</button></div>` : "";
      body = none || `<div class="sched-list">${list}</div>${more}`;
    }
    const dayGames = byDay.get(schedDay) || [];
    if (isNM()) return `${chips}<div class="nm-stick"><div class="sd-wrap"><button type="button" class="sd-arrow sd-prev" data-sd-scroll="-1" aria-label="Show earlier days and results" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>Results</button><div class="sched-days" role="group" aria-label="Choose a day">${tabs}</div><button type="button" class="sd-arrow sd-next" data-sd-scroll="1" aria-label="Show later days" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>${quickBarHTML(dayGames)}</div>${nmTzHTML()}${body}<p class="nm-key"><a href="#platforms">What do the colors mean?</a></p>`;
    return `${chips}<div class="sd-wrap"><button type="button" class="sd-arrow sd-prev" data-sd-scroll="-1" aria-label="Show earlier days and results" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>Results</button><div class="sched-days" role="group" aria-label="Choose a day">${tabs}</div><button type="button" class="sd-arrow sd-next" data-sd-scroll="1" aria-label="Show later days" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>${body}`;
  }

  /** "Is my team on today, and where?" answered in one line, with a button to the game. */
  function teamTodayHTML(key) {
    const keys = new Set([key]);
    const games = schedGames.filter((g) => g.away && playsIn(g, keys)).sort((x, y) => x.date - y.date);
    const today = dayKey(new Date());
    const name = esc(shortTeam(key));
    const vs = (g) => {
      const home = gameTeamKey(g, g.home) === key;
      const opp = home ? g.away : g.home;
      return `${home || g.neutral ? "vs." : "at"} ${esc(opp.short || opp.name)}`;
    };
    const where = (g) => (g.platforms.length ? `on ${esc(g.platforms.slice(0, 2).map((p) => p.name).join(" & "))}` : "channel not announced yet");
    const btn = (g, label = "Where to watch") => `<button type="button" class="btn btn-primary" data-game="${esc(g.id)}">${ICON.play}${label}</button>`;
    const todays = games.filter((g) => dayKey(g.date) === today);
    const g = todays.find((x) => x.state !== "post") || todays[0];
    let text, action = "";
    if (g && g.state === "in") { text = `<strong>${name} is playing now</strong> ${vs(g)} · ${where(g)}`; action = btn(g); }
    else if (g && g.state === "pre") { text = `<strong>${name} plays today</strong> ${vs(g)} · ${esc(clock(g))} ${where(g)}`; action = btn(g); }
    else {
      const next = games.find((x) => dayKey(x.date) > today);
      const played = g ? `${name} played today ${vs(g)}${g.home.score !== "" ? ` (final ${esc(g.away.score)}–${esc(g.home.score)})` : ""}. ` : `<strong>${name} doesn't play today.</strong> `;
      if (next) { text = `${played}Next: ${esc(dayLabel(next.date))} ${vs(next)} · ${esc(clock(next))} ${where(next)}`; action = btn(next); }
      else text = `${played}No games in the next ${DAYS_AHEAD} days.`;
    }
    return `<div class="team-today"><p>${text}</p>${action}</div>`;
  }

  /** Redraw just the schedule's tabs and list, so the page doesn't jump and the search box keeps focus. */
  function refreshSchedule(focusSel) {
    const el = $("#schedBody");
    if (!el) return render();
    el.innerHTML = schedBodyHTML();
    alignStrip();
    if (isNM()) { nmEdges($(".nm-quick")); }
    refreshTeamsRow();
    if (focusSel) $(focusSel)?.focus({ preventScroll: true });
  }

  function setConf(value) {
    schedConf = value; schedAll = false;
    try { value ? localStorage.setItem("fc-conf", value) : localStorage.removeItem("fc-conf"); } catch { /* storage unavailable */ }
    refreshSchedule();
    const fb = $("#schedFreeBox"); if (fb) fb.innerHTML = schedFreeBoxHTML();
    const sel = $("#schedConf");
    if (sel) sel.value = value;
    fx("show", $$("#schedBody .srow").slice(0, 8), { y: 8, step: 0.03 });
  }
  document.addEventListener("change", (e) => { if (e.target.id === "schedConf") setConf(e.target.value); });

  // ----- "Find a team" suggestions -----
  function teamSuggestions(q) {
    if (!q.trim()) return [];
    const nq = norm(q.trim());
    const counts = new Map();
    for (const g of schedGames) if (g.away) for (const t of [g.away, g.home]) { const k = gameTeamKey(g, t); if (k) counts.set(k, (counts.get(k) || 0) + 1); }
    return state.teams
      .filter((t) => (state.league === "all" || t.league === state.league) && matchesQuery(teamText(t), q))
      .map((t) => ({ t, n: counts.get(t.key) || 0, starts: norm(t.name).startsWith(nq) || norm(t.short || "").startsWith(nq) ? 1 : 0, picked: schedTeams.includes(t.key) }))
      .sort((a, b) => b.starts - a.starts || (b.n > 0) - (a.n > 0) || a.t.name.length - b.t.name.length || a.t.name.localeCompare(b.t.name))
      .slice(0, 6);
  }
  function renderSuggest() {
    const box = $("#schedSuggest"), input = $("#schedFind");
    if (!box || !input) return;
    const list = teamSuggestions(schedQuery);
    if (sugIndex >= list.length) sugIndex = list.length - 1;
    box.innerHTML = list.length
      ? list.map(({ t, n, picked }, i) => `<li role="option" id="sug-${i}" class="sug" data-sched-pick="${esc(t.key)}" aria-selected="${i === sugIndex}">
          ${logoHTML(t)}${sugNameHTML(t)}
          <span class="sug-n">${picked ? "Added" : n ? plural(n, "game") : "No games"}</span></li>`).join("")
      : schedQuery.trim() ? `<li class="sug-empty" role="presentation">No team matches “${esc(schedQuery.trim())}”</li>` : "";
    const open = !!schedQuery.trim();
    box.hidden = !open;
    input.setAttribute("aria-expanded", String(open && list.length > 0));
    if (sugIndex >= 0 && list.length) input.setAttribute("aria-activedescendant", `sug-${sugIndex}`); else input.removeAttribute("aria-activedescendant");
  }
  function closeSuggest() {
    sugIndex = -1;
    const box = $("#schedSuggest");
    if (box) box.hidden = true;
    $("#schedFind")?.setAttribute("aria-expanded", "false");
    $("#schedFind")?.removeAttribute("aria-activedescendant");
  }
  function pickTeam(key) {
    if (!schedTeams.includes(key)) schedTeams.push(key);
    schedQuery = ""; sugIndex = -1;
    const input = $("#schedFind");
    if (input) input.value = "";
    closeSuggest();
    schedDay = TEAM_TAB; schedAll = false;
    refreshSchedule();
    fx("show", $$("#schedBody .srow, #schedBody .sched-team-head"), { y: 8, step: 0.03 });
  }
  document.addEventListener("input", (e) => {
    if (e.target.id !== "schedFind") return;
    schedQuery = e.target.value; sugIndex = schedQuery.trim() ? 0 : -1;
    renderSuggest();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.id !== "schedFind") return;
    const n = $$("#schedSuggest .sug").length;
    if (e.key === "ArrowDown" && n) { e.preventDefault(); sugIndex = (sugIndex + 1) % n; renderSuggest(); }
    else if (e.key === "ArrowUp" && n) { e.preventDefault(); sugIndex = (sugIndex - 1 + n) % n; renderSuggest(); }
    else if (e.key === "Enter") {
      e.preventDefault();
      const opt = $$("#schedSuggest .sug")[Math.max(0, sugIndex)];
      if (opt) pickTeam(opt.dataset.schedPick);
    } else if (e.key === "Escape" && (schedQuery || !$("#schedSuggest").hidden)) {
      e.preventDefault(); e.stopPropagation();
      schedQuery = ""; e.target.value = ""; closeSuggest();
    }
  });
  // Close the suggestions when focus or a click goes elsewhere.
  document.addEventListener("focusout", (e) => {
    if (e.target.id === "schedFind" && !e.relatedTarget?.closest?.(".sched-find")) setTimeout(() => { if (!$(".sched-find")?.contains(document.activeElement)) closeSuggest(); }, 120);
  });
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest?.(".sched-find")) closeSuggest(); });

  function sortForShelf(games) {
    return [...games].sort((a, b) => notability(b) - notability(a) || a.date - b.date);
  }

  function pickHero(games) {
    const now = Date.now();
    const cands = games.filter((g) => !g.tba && g.away && g.state !== "post" && g.date - now < 4 * 86400000);
    if (!cands.length) return games.find((g) => g.tba) || null;
    const score = (g) =>
      (g.state === "in" ? 6 : 0) +
      (g.home.rank ? 4 - g.home.rank / 10 : 0) + (g.away.rank ? 4 - g.away.rank / 10 : 0) +
      (g.platforms.some((p) => BROADCAST.has(p.id)) ? 3 : 0) +
      (g.platforms.some((p) => NATIONAL.has(p.id)) ? 2 : 0) -
      (g.date - now) / 86400000;
    const ranked = [...cands].sort((a, b) => score(b) - score(a));
    const top = ranked[0];
    // Unrivaled can't win on rankings, so it takes turns: when its next game is in the window and
    // something else is on top, every other visit features the Unrivaled game instead. Live games always win.
    const unr = ranked.find((g) => g.league === "unrivaled");
    if (!unr || top.league === "unrivaled" || top.state === "in") return top;
    if (state.league && state.league !== "all") return top;
    let turn = 0;
    try { turn = (Number(localStorage.getItem("heroTurn")) || 0) + (pickHero.flipped ? 0 : 1); localStorage.setItem("heroTurn", turn); } catch {}
    pickHero.flipped = true;
    return turn % 2 ? unr : top;
  }

  /* Players Era Showcase feature card: from 6 AM Central on Dec 18 until the last game ends.
     Add ?pe-preview to the address to see it early. */
  const PE_START = Date.parse("2026-12-18T12:00:00Z");
  let peOpen = (() => { try { return sessionStorage.getItem("peOpen") === "1"; } catch { return false; } })();
  function playersEraGames() {
    // Today onward comes from the main load; yesterday's finals come from the "Yesterday" tab's load.
    const all = [...new Map([...(lastNight || []), ...state.games].map((g) => [g.id, g])).values()];
    return all.filter((g) => g.league === "ncaa" && g.away && /Players Era/i.test(g.note || "")
      && g.date >= Date.parse("2026-12-19T06:00:00Z") && g.date < Date.parse("2026-12-21T12:00:00Z")).sort((a, b) => a.date - b.date);
  }
  function playersEraHTML() {
    if (state.league !== "all" && state.league !== "ncaa") return "";
    const preview = /pe-preview/.test(location.search);
    if (!preview && Date.now() < PE_START) return "";
    const games = playersEraGames();
    if (!games.length) return "";
    const last = games[games.length - 1];
    if (!preview && (last.state === "post" || Date.now() > last.date.getTime() + 4 * 3600000)) return "";
    games.forEach((g) => gameById.set(g.id, g));
    const teams = [...new Map(games.flatMap((g) => [g.away, g.home]).map((t) => [t.id || t.name, t])).values()]
      .sort((a, b) => (a.rank || 99) - (b.rank || 99));
    const ranked = teams.every((t) => t.rank);
    const num = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"][teams.length] || teams.length;
    const gnum = ["", "One game", "Two games", "Three games", "Four games", "Five games", "Six games", "Seven games", "Eight games"][games.length] || `${games.length} games`;
    const first = games[0].date, lastD = last.date;
    const span = dayKey(first) === dayKey(lastD) ? first.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
      : `${first.toLocaleDateString(undefined, { weekday: "long" })} & ${lastD.toLocaleDateString(undefined, { weekday: "long" })}, ${first.toLocaleDateString(undefined, { month: "short", day: "numeric" })}–${lastD.toLocaleDateString(undefined, { day: "numeric" })}`;
    const ab = (t) => esc(t.abbr || t.short);
    const peLogo = (t, px) => (t.logo ? `<img src="${esc(sizedLogo(t.logo, px))}" alt="" decoding="async" data-initials="${esc(initials(t.name))}">` : logoHTML(t, { size: px / 2 }));
    const tile = (t) => `<span class="pe-tile">${peLogo(t, 80)}</span>`;
    const byDay = new Map();
    for (const g of games) { const k = dayKey(g.date); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(g); }
    const ch = (g) => (g.platforms[0] ? esc(g.platforms[0].name) : "TBA");
    const when = (g) => g.state === "in" ? `<span class="live-badge">LIVE</span>` : g.state === "post" ? "Final" : esc(timeLabel(g).replace(/\s+[A-Z]{2,5}$/, ""));
    const score = (g, t) => (g.state !== "pre" && t.score != null && t.score !== "" ? ` <b class="pe-sc">${esc(t.score)}</b>${g.state === "post" && t.winner ? '<span class="sr-only">, winner</span>' : ""}` : "");
    const side = (g, t, o) => `class="nm${g.state === "post" && o.winner ? " pe-lost" : ""}"`;
    const days = [...byDay].map(([k, list]) => `<div class="pe-day"><h3>${esc(new Date(k).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }))}</h3>
        ${list.map((g) => `<button type="button" class="pe-game${g.state === "post" ? " is-final" : ""}" data-game="${esc(g.id)}" aria-label="${esc(g.away.short)} ${g.state === "post" ? esc(g.away.score) + " " : ""}vs. ${esc(g.home.short)}${g.state === "post" ? " " + esc(g.home.score) + ", final" : `, ${esc(timeLabel(g))}`}, ${ch(g)}">
          <span class="pe-time">${when(g)}</span>
          <span class="pe-match">${tile(g.away)}<span ${side(g, g.away, g.home)}>${ab(g.away)}${score(g, g.away)}</span><span class="vs">vs.</span>${tile(g.home)}<span ${side(g, g.home, g.away)}>${ab(g.home)}${score(g, g.home)}</span></span>
          <span class="pe-ch">${ch(g)}</span></button>`).join("")}</div>`).join("");
    const next = games.find((g) => g.state !== "post") || games[0];
    return `<article class="pe${peOpen ? " is-open" : ""}" aria-labelledby="peTitle">
      <div class="pe-in">
        <div class="pe-head">
          <div class="pe-eyebrow"><b>Featured event</b> · Division I College</div>
          <h2 class="pe-title" id="peTitle">Players Era Showcase</h2>
          <p class="pe-sub">${num} ${ranked ? "ranked " : ""}teams. ${gnum}. ${esc(span)}.</p>
        </div>
        <ul class="pe-teams" aria-label="Teams in the showcase">${teams.map((t) => `<li class="pe-team"><button type="button" data-team="${esc(`ncaa:${t.id}`)}" aria-label="${esc(t.name || t.short)} schedule"><span class="pe-tile pe-tile-lg">${peLogo(t, 160)}</span><span class="pe-nm">${t.rank ? `<i>${t.rank}</i>` : ""}${esc(t.short)}</span></button></li>`).join("")}</ul>
        <button type="button" class="btn pe-more" data-pe-toggle aria-expanded="${peOpen}" aria-controls="peDays">${peOpen ? "Hide games" : `See all ${games.length} games`}</button>
        <div class="pe-days" id="peDays">${days}</div>
        <div class="pe-foot">
          <button type="button" class="btn pe-btn-light" data-game="${esc(next.id)}">Where to watch</button>
          <button type="button" class="btn pe-btn-ghost" data-open-big>Must-Watch Games <span aria-hidden="true">→</span></button>
        </div>
      </div>
    </article>`;
  }

  // ---------- Full-season schedule on the WNBA and Unrivaled pages ----------
  // WNBA: every team's 2027 schedule from ESPN (15 small requests, only on the WNBA page), cached 12 hours.
  // Games inside the 10-day window use the live scoreboard copy (scores, channels).
  const WNBA_TEAM_IDS = [20, 19, 3, 129689, 4, 5, 17, 6, 8, 9, 11, 132052, 14, 131935, 16];
  const WS_KEY = "wnbaSeason27v2";
  let wnbaSeason = null; // { at, events: [trimmed ESPN events] }
  try { wnbaSeason = JSON.parse(localStorage.getItem(WS_KEY) || "null"); } catch {}
  let wnbaSeasonLoading = false, wnbaParsed = null;
  function loadWnbaSeason() {
    if (wnbaSeasonLoading || (wnbaSeason && Date.now() - wnbaSeason.at < 12 * 3600e3)) return;
    wnbaSeasonLoading = true;
    Promise.all(WNBA_TEAM_IDS.map((id) => getJSON(`${ESPN}/wnba/teams/${id}/schedule?season=2027`).catch(() => null))).then((rs) => {
      wnbaSeasonLoading = false;
      const byId = new Map();
      for (const r of rs) for (const e of r?.events || []) {
        const c = e.competitions?.[0];
        if (!c || !e.id) continue;
        byId.set(e.id, { id: e.id, date: e.date, competitions: [{
          competitors: (c.competitors || []).map((x) => ({ homeAway: x.homeAway, score: x.score, winner: x.winner, team: { id: x.team?.id, abbreviation: x.team?.abbreviation, displayName: x.team?.displayName, shortDisplayName: x.team?.shortDisplayName, logo: x.team?.logos?.[0]?.href || "" } })),
          broadcasts: (c.broadcasts || []).map((b) => ({ names: b.names, media: b.media ? { shortName: b.media.shortName } : undefined })),
          venue: c.venue ? { fullName: c.venue.fullName, address: c.venue.address } : undefined,
          neutralSite: c.neutralSite, timeValid: c.timeValid, status: { type: { state: c.status?.type?.state, shortDetail: c.status?.type?.shortDetail } },
        }] });
      }
      if (!byId.size) { if (!wnbaSeason) { wnbaSeason = { at: Date.now() - 11 * 3600e3, events: [] }; rerenderSeason(); } return; }
      wnbaSeason = { at: Date.now(), events: [...byId.values()] };
      wnbaParsed = null;
      try { localStorage.setItem(WS_KEY, JSON.stringify(wnbaSeason)); } catch {}
      rerenderSeason();
    });
  }
  function rerenderSeason() { if (state.view === "home" && state.league === "wnba" && !state.q) render(); }
  function seasonGames(lg) {
    let all;
    if (lg === "wnba") {
      loadWnbaSeason();
      if (!wnbaSeason) return null;
      if (!wnbaParsed) wnbaParsed = wnbaSeason.events.map((e) => parseEspnEvent(e, "wnba")).filter(Boolean);
      const live = new Map(state.games.filter((g) => g.league === "wnba").map((g) => [g.id, g]));
      all = wnbaParsed.map((g) => live.get(g.id) || g);
    } else all = unrivaledGames().map((g) => (g.date.getTime() < Date.now() - 3 * 3600e3 ? { ...g, state: "post" } : g));
    all.sort((a, b) => a.date - b.date);
    return { list: all, opening: all[0]?.date };
  }
  let season = { lg: "", month: "", team: "" };
  const ssKey = (t) => (t ? t.abbr || t.short || t.name : "");
  const ssMonth = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  function seasonHTML(lg, { full = false } = {}) {
    const L = LEAGUES[lg];
    const data = seasonGames(lg);
    const id = `id="season" aria-labelledby="ssTitle"`;
    if (!data) return `<section class="ss" ${id}><h2 class="ss-title" id="ssTitle">Season schedule</h2><div class="notice">Loading the ${esc(L.name)} season schedule…</div></section>`;
    const all = data.list;
    if (!all.length) return "";
    if (season.lg !== lg) season = { lg, month: "", team: "" };
    all.forEach((g) => gameById.set(g.id, g));
    const teamMap = new Map();
    for (const g of all) for (const t of [g.away, g.home]) if (t && g.away) teamMap.set(ssKey(t), t.short || t.name);
    const teams = [...teamMap].sort((a, b) => a[1].localeCompare(b[1]));
    if (season.team && !teamMap.has(season.team)) season.team = "";
    const list = season.team ? all.filter((g) => g.away && (ssKey(g.away) === season.team || ssKey(g.home) === season.team)) : all;
    const months = [];
    for (const g of list) { const k = ssMonth(g.date); let m = months.find((x) => x.k === k); if (!m) months.push(m = { k, d: g.date, n: 0 }); m.n++; }
    if (!months.some((m) => m.k === season.month)) { const nx = list.find((g) => g.state !== "post"); season.month = nx ? ssMonth(nx.date) : months[months.length - 1].k; }
    const mName = (d, o) => d.toLocaleDateString(undefined, { month: o });
    const dShort = (d) => d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const openKey = data.opening && dayKey(data.opening);
    const sep = (g) => (g.neutral || lg === "unrivaled" ? "vs." : "at");
    const side = (t) => `<span class="ss-side">${logoHTML(t, { size: 28 })}<span class="ss-full">${esc(t.short || t.name)}</span><span class="ss-ab">${esc(t.abbr || t.short || t.name)}</span></span>`;
    const finalLink = "https://www.unrivaled.basketball/schedule";
    const row = (g) => {
      if (g.state === "post") {
        const scored = g.away && g.away.score !== "" && g.away.score != null && g.home.score !== "" && g.home.score != null;
        const ot = /(\d?OT)/i.exec(g.statusText || "");
        const fin = ot ? `Final/${esc(ot[1].toUpperCase())}` : "Final";
        const name = g.away ? `${g.away.short} ${sep(g)} ${g.home.short}` : g.title;
        const team = (t) => `<span class="ss-side${scored && !t.winner ? " lost" : ""}${scored && t.winner ? " won" : ""}">${logoHTML(t, { size: 28 })}<span class="ss-full">${esc(t.short || t.name)}</span><span class="ss-ab">${esc(t.abbr || t.short || t.name)}</span>${scored ? `<b class="ss-sc">${esc(t.score)}</b>` : ""}</span>`;
        const match = g.away ? `${team(g.away)}<span class="vs">${sep(g)}</span>${team(g.home)}` : `<span class="ss-full ss-title-only">${esc(g.title)}</span>`;
        const label = `${name}, final${scored ? `, ${g.away.short} ${g.away.score}, ${g.home.short} ${g.home.score}` : ""}`;
        if (!scored && lg === "unrivaled") return `<a class="ss-row is-final no-tv" href="${finalLink}" target="_blank" rel="noopener" aria-label="${esc(label)}, see the result on unrivaled.basketball (opens a new tab)"><span class="ss-time">${fin}</span><span class="ss-mid"><span class="ss-match">${match}</span><span class="ss-ev">Result on unrivaled.basketball ↗</span></span></a>`;
        return `<button type="button" class="ss-row is-final no-tv" data-game="${esc(g.id)}" aria-label="${esc(label)}"><span class="ss-time">${fin}</span><span class="ss-mid"><span class="ss-match">${match}</span></span></button>`;
      }
      const tv = lg === "unrivaled" ? "" : g.platforms[0] ? `<span class="ss-tv">${esc(g.platforms[0].name)}</span>` : `<span class="ss-tv tba">TV TBA</span>`;
      const time = g.state === "in" ? `<span class="live-badge">LIVE</span>` : g.timeValid === false ? "TBD" : esc(g.date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }));
      const name = g.away ? `${g.away.short} ${sep(g)} ${g.home.short}` : g.title;
      const mine = season.team && g.away ? " mine" : "";
      const ev = lg === "unrivaled" && (g.note || g.subtitle) ? `<span class="ss-ev">${esc(g.note || g.subtitle)}</span>` : "";
      return `<button type="button" class="ss-row${mine}${tv ? "" : " no-tv"}" data-game="${esc(g.id)}" aria-label="${esc(name)}, ${esc(g.date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}, ${g.timeValid === false ? "time to be announced" : esc(timeLabel(g))}, ${g.platforms[0] ? esc(g.platforms.map((p) => p.name).join(", ")) : "TV to be announced"}">
        <span class="ss-time">${time}</span>
        <span class="ss-mid"><span class="ss-match">${g.away ? `${side(g.away)}<span class="vs">${sep(g)}</span>${side(g.home)}` : `<span class="ss-full ss-title-only">${esc(g.title)}</span>`}</span>${ev}</span>${tv}</button>`;
    };
    const days = (gs) => {
      const by = new Map();
      for (const g of gs) { const k = dayKey(g.date); if (!by.has(k)) by.set(k, []); by.get(k).push(g); }
      return [...by].map(([k, l]) => `<div class="ss-day"><h4>${esc(l[0].date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}${k === openKey ? ` · <em>Opening night</em>` : ""}</h4>${l.map(row).join("")}</div>`).join("");
    };
    const shown = season.team ? list : list.filter((g) => ssMonth(g.date) === season.month);
    const i = months.findIndex((m) => m.k === season.month), next = months[i + 1];
    const tName = season.team && teamMap.get(season.team);
    const note = lg === "wnba" ? "TV channels are added as networks announce them, usually a few weeks before each month." : "Every game airs on TNT, truTV and HBO Max.";
    const label = lg === "wnba" ? "2027 regular season" : "2027 season";
    return `<section class="ss" ${id}>
      <p class="ss-eyebrow"><b style="color:${L.color}">${esc(L.name)}</b> · ${label}</p>
      <h2 class="ss-title" id="ssTitle">${tName ? `${esc(tName)} schedule` : full ? "Full season schedule" : "Season schedule"}</h2>
      <p class="ss-sum">${list.length} ${list.length === 1 ? "game" : "games"} · ${esc(dShort(list[0].date))} – ${esc(dShort(list[list.length - 1].date))} · Times in ${esc(tzName())}</p>
      <div class="ss-controls">
        <div class="ss-team"><select data-ss-team aria-label="Show one team's schedule"><option value="">All teams</option>${teams.map(([k, n]) => `<option value="${esc(k)}"${k === season.team ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
        <div class="ss-months" role="group" aria-label="${season.team ? "Jump to month" : "Month"}">${months.map((m) => `<button type="button" data-ss-month="${m.k}" aria-pressed="${!season.team && m.k === season.month}" aria-label="${esc(mName(m.d, "long"))}, ${m.n} games">${esc(mName(m.d, "short"))}<small>${m.n}</small></button>`).join("")}</div>
      </div>
      <p class="ss-note">${note}</p>
      ${season.team ? months.map((m) => `<h3 class="ss-month-h" id="ss-${m.k}">${esc(mName(m.d, "long"))}</h3>${days(list.filter((g) => ssMonth(g.date) === m.k))}`).join("") : days(shown)}
      ${!season.team && next ? `<div class="ss-next"><button type="button" class="btn" data-ss-month="${next.k}" data-ss-scroll>${esc(mName(next.d, "long"))} games <span aria-hidden="true">→</span></button></div>` : ""}
    </section>`;
  }
  function seasonHash() {
    const h = `#season/${season.lg}${season.team ? `/${encodeURIComponent(season.team)}` : ""}`;
    if (location.hash !== h) history.replaceState(history.state, "", h);
  }
  const scrollToSeason = () => { const s = $("#season"); if (s) s.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };

  function featureHTML(g, real) {
    gameById.set(g.id, g);
    const lg = LEAGUES[g.league];
    const pi = priceInfo(g.platforms);
    const rk = (t) => (t.rank ? `<span class="hero-rk">${t.rank} </span>` : "");
    const titleHTML = g.away ? `${rk(g.away)}${esc(g.away.short)} ${g.neutral ? "vs." : "at"} ${rk(g.home)}${esc(g.home.short)}` : esc(g.title);
    // Each team: logo, and while the game is live its score right underneath (leader bright, trailer dimmer).
    const live = g.state === "in" && g.away && g.away.score != null && g.home.score != null && g.away.score !== "" && g.home.score !== "";
    const lead = live ? Math.sign(Number(g.away.score) - Number(g.home.score)) : 0;
    const side = (tm, trailing) => `<div class="hero-team">${logoHTML(tm, { size: 170, eager: true })}${live ? `<span class="hero-score${trailing ? " trail" : ""}" aria-label="${esc(tm.short || tm.name)} ${esc(tm.score)}">${esc(tm.score)}</span>` : ""}</div>`;
    const logos = g.away ? `${side(g.away, lead < 0)}<span class="vs">${g.neutral ? "vs." : "at"}</span>${side(g.home, lead > 0)}` : "";
    const yours = includedForMe(g) ? g.platforms.filter((p) => myCoverage().has(p.id)) : [];
    const verdict = pi.kind === "free" ? `Free on ${pi.free.map((p) => p.name).join(", ")}`
      : yours.length ? `Yours on ${yours.map((p) => p.name).join(", ")}`
        : pi.kind === "paid" ? "Subscription needed" : "Broadcast TBA";
    const chNames = g.platforms.slice(0, 3).map((p) => p.name).join(", ");
    const heroChip = pi.kind === "free" ? `Free · ${pi.free.map((p) => p.name).join(", ")}` : yours.length ? `Yours · ${yours.map((p) => p.name).join(", ")}` : pi.kind === "paid" ? `Paid · ${chNames}` : "Broadcast TBA";
    const verdictCls = pi.kind === "free" ? "free" : yours.length ? "mine" : pi.kind === "paid" ? "paid" : "tba";
    const w27 = g.id === "wnba-2027-open" ? wnba27Games().sort((a, b) => a.date - b.date).map(cardHTML).join("") : "";
    const hero = `<article class="hero${w27 ? " hero-w27" : ""}">
      <div class="hero-bg" style="${artBackground(g)}"></div>
      <div class="hero-logos">${logos}</div>
      <div class="hero-content">
        <span class="eyebrow" style="--c:${lg.color}"><span class="league-tag">${esc(lg.name)}</span>${g.state === "in" ? `<span class="live-badge">LIVE</span>` : "<span class=\"hero-feat\">· Featured</span>"}</span>
        <h2>${titleHTML}</h2>
        ${showcaseName(g) ? `<div class="m-event-line hero-event-line">${ICON.trophy || ""}${esc(showcaseName(g))}</div>` : ""}
        <div class="meta">${esc(g.state === "in" ? g.statusText : whenLabel(g, "long"))}${g.note && !showcaseName(g) ? " · " + esc(g.note) : ""}${!g.away && g.subtitle && !w27 ? " · " + esc(g.subtitle) : ""}</div>
        ${w27 ? `<div class="hero-w27-cards">${w27}</div>` : ""}
        <div class="platform-row hero-platforms"${w27 ? " hidden" : ""}><span class="pill hero-verdict ${verdictCls}">${esc(heroChip)}</span></div>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" data-game="${esc(g.id)}">${ICON.play}Where to watch</button>
          ${bigGames().length > 1 ? `<button type="button" class="btn btn-ghost hero-more" data-open-big>Must-Watch Games <span aria-hidden="true">→</span></button>` : ""}
        </div>
      </div>
    </article>`;

    // Up Next rail: the most notable games in the next ~36 hours, in time order.
    const now = Date.now();
    let next = real.filter((g2) => g2.id !== g.id && g2.state !== "post" && g2.date - now < 36 * 3600000);
    next = sortForShelf(next).slice(0, 6).sort((a, b) => a.date - b.date);
    let rail = "";
    if (next.length) {
      rail = `<aside class="rail" aria-label="Up next">
        <div class="rail-head"><h2>Up Next</h2><span>Your local time</span></div>
        <ul class="rail-list">${next.map((x) => {
          gameById.set(x.id, x);
          const ch = x.platforms[0];
          return `<li><button type="button" class="rail-item" data-game="${esc(x.id)}" aria-label="${esc(matchupLabel(x))}, ${esc(whenLabel(x))}">
            <span class="rail-time">${x.state === "in" ? '<span class="live-badge">LIVE</span>' : esc(clock(x))}<small>${esc(x.state === "in" ? x.statusText : dayLabel(x.date))}</small></span>
            <span style="min-width:0"><span class="rail-match" style="display:block">${x.away.rank ? `<span class="rk">${x.away.rank}</span>` : ""}${esc(x.away.short)} ${x.neutral ? "vs" : "@"} ${x.home.rank ? `<span class="rk">${x.home.rank}</span>` : ""}${esc(x.home.short)}</span>
            <span class="rail-sub">${ch ? `<span class="ptag ${ch.access}">${esc(ch.name)}</span>` : '<span class="ptag more">TBA</span>'}</span></span>
          </button></li>`;
        }).join("")}</ul>
      </aside>`;
    }
    return `<div class="feature"${rail ? "" : ' style="grid-template-columns:minmax(0,1fr)"'}>${hero}${rail}</div>`;
  }

  // ---------- teams ----------
  function viewHash() { return state.view === "home" ? "" : state.view === "feature" ? `featured/${featurePage}` : state.view === "more" && morePage ? `more/${morePage}` : state.view; }
  function renderMore() {
    const el = $("#view-more");
    if (morePage === "news") {
      el.innerHTML = `<a class="nm-back" href="#more">${ICON.left}More</a>${newsSectionHTML() || `<div class="notice">Headlines aren't available right now. Please try again later.</div>`}`;
      return;
    }
    const go = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    const row = (attrs, name, sub = "", tag = "a") => `<li><${tag} ${attrs}><span>${name}${sub ? `<small>${sub}</small>` : ""}</span>${go}</${tag}></li>`;
    const btn = (attrs, name, sub) => row(`type="button" ${attrs}`, name, sub, "button");
    const seg = (label, opts) => `<div class="nm-set"><span>${label}</span><div role="group" aria-label="${label}">${opts.map(([attrs, name, on]) => `<button type="button" ${attrs} aria-pressed="${on}">${name}</button>`).join("")}</div></div>`;
    el.innerHTML = `<h2 class="nm-title">More</h2>
      <h3>Listen and read</h3>
      <ul>${row('href="/watch"', "TheIXPodcast", "Episodes and videos")}${row('href="#more/news"', "News", "Latest headlines")}</ul>
      <h3>WNBA 2027</h3>
      <ul>${row('href="#season/wnba"', "Full schedule", "By month or by team")}${row('href="/draft-lottery"', "2027 Draft", "Lottery results and mock draft")}${row('href="/schedule-videos"', "Schedule release videos", "All 15 teams")}</ul>
      <h3>Settings</h3>
      ${seg("Look", [['data-nm-theme="light"', "Light", isLight()], ['data-nm-theme="dark"', "Dark", !isLight()]])}
      ${seg("Channels for", [['data-region="us"', "United States", state.region === "us"], ['data-region="ca"', "Canada", state.region === "ca"]])}
      <h3>About</h3>
      <ul>${row('href="/how-it-works"', "How The Tip-Off works", "50-second video")}${btn('class="install-link" data-install', "Install the app")}${btn("data-qr-open", "Share The Tip-Off")}${row('href="/privacy"', "Privacy")}</ul>`;
  }
  function renderFeature() {
    const el = $("#view-feature");
    const f = FEATURES[featurePage];
    const back = `<a class="nm-back" href="#home">${ICON.left}Back to games</a>`;
    if (state.loading) { el.innerHTML = `${back}<div class="skel-feature" aria-busy="true" aria-label="Loading"><div class="skel"></div><div class="skel"></div></div>`; return; }
    const html = f ? f.html() : "";
    el.innerHTML = `${back}${html ? `<div class="nm-feature nm-feature-${esc(featurePage)}">${html}</div>${featurePage === "wnba-2027" ? '<a class="btn btn-primary nm-full" href="#season/wnba">See the full 2027 schedule</a>' : ""}`
      : `<div class="notice">This feature isn't running right now. <a class="inline-link" href="#home">See today's games</a></div>`}`;
    if (featurePage === "players-era") loadLastNight();
  }
  function renderTeams() {
    const el = $("#view-teams");
    let teams = state.teams.filter((t) => state.league === "all" || t.league === state.league);
    if (state.q) teams = teams.filter((t) => matchesQuery(teamText(t), state.q));
    const favs = teams.filter((t) => state.favs.has(t.key));
    const order = ["wnba", "unrivaled", "upshot", "fiba", "ncaa"];
    let html = `<div class="page-head"><h2 class="page-title">Every team, every channel</h2>
      <p class="dek">Follow your favorite teams across the WNBA, women's college basketball, Unrivaled, UpShot, and international basketball. Explore complete game schedules, find out where to watch, and see which broadcasts are free or require a subscription. Star your favorite teams to keep their upcoming games front and center on your home page.</p></div>`;
    if (favs.length) html += `${secHead("My Teams", plural(favs.length, "team"), { color: "var(--paid)" })}<div class="grid team-grid">${favs.map(teamTileHTML).join("")}</div>`;
    for (const lg of order) {
      const list = teams.filter((t) => t.league === lg).sort((a, b) => a.name.localeCompare(b.name));
      if (!list.length) continue;
      let az = "";
      if (lg === "ncaa" && list.length > 40) {
        const letters = [...new Set(list.map((t) => t.name[0].toUpperCase()))];
        az = `<nav class="az" aria-label="Jump to letter">${letters.map((l) => `<a href="#ncaa-${l}" data-anchor>${l}</a>`).join("")}</nav>`;
      }
      let lastLetter = "";
      const tiles = list.map((t) => {
        const l = t.name[0].toUpperCase();
        const anchor = lg === "ncaa" && az && l !== lastLetter ? ` id="ncaa-${l}"` : "";
        lastLetter = l;
        return anchor ? teamTileHTML(t).replace("<button", `<button${anchor}`) : teamTileHTML(t);
      }).join("");
      html += `<div data-brand-league="${lg}">${secHead(LEAGUES[lg].name, plural(list.length, "team"), { color: LEAGUES[lg].color })}${az}<div class="grid team-grid" style="padding-top:12px">${tiles}</div></div>`;
    }
    if (!teams.length) html += emptyHTML("No teams match", "Check the spelling, or set the league filter to All.");
    el.innerHTML = html;
  }

  // ---------- platforms ----------
  function platformCardHTML(p) {
    const leagues = Object.values(LEAGUES).filter((l) => leaguePlatformIds(l).includes(p.id));
    const count = state.games.filter((g) => !g.tba && upcoming(g) && g.platforms.some((x) => x.id === p.id)).length;
    return `<button type="button" class="plat" data-platform="${esc(p.name)}" aria-label="${esc(p.name)}, ${esc(ACCESS_LABEL[p.access])}, ${esc(p.price)}. ${count ? `See ${count} upcoming games` : "No listed games this week"}">
      <div class="plat-top"><h3>${esc(p.name)}</h3><span class="plat-badges">${p.access !== "free" && myCoverage().has(p.id) ? `<span class="access mine">${ICON.check}Yours</span>` : ""}<span class="access ${p.access}">${esc(ACCESS_LABEL[p.access])}</span></span></div>
      <div class="price">${esc(p.price)}</div>
      <p>${esc(p.note)}</p>
      ${leagues.length ? `<div class="leagues">${leagues.map((l) => `<span class="ltag" style="--c:${l.color}">${esc(l.short)}</span>`).join("")}</div>` : ""}
      <div class="count">${count ? `<span><b>${count}</b> ${count === 1 ? "game" : "games"} in the next ${DAYS_AHEAD} days</span><span aria-hidden="true">→</span>` : `<span>No listed games in the next ${DAYS_AHEAD} days</span>`}</div>
    </button>`;
  }

  function renderPlatforms() {
    const el = $("#view-platforms");
    let list = regionPlatforms();
    if (state.league !== "all") list = list.filter((p) => leaguePlatformIds(LEAGUES[state.league]).includes(p.id));
    if (state.q) list = list.filter((p) => matchesQuery(norm(`${p.name} ${p.note}`), state.q));
    list = list.filter(priceFilterPlatform);
    const groups = [
      ["Free to watch", "No subscription needed", (p) => isFreeAccess(p.access), "var(--free)"],
      ["Streaming subscriptions", "Monthly or seasonal plans", (p) => p.access === "paid", "var(--paid)"],
      ["Cable & live-TV networks", state.region === "ca" ? "A TV provider or the network's own streaming plan" : "Cable or a live-TV streaming service", (p) => p.access === "tv", "var(--tv)"],
    ];
    const ca = state.region === "ca";
    let html = `<div class="page-head"><h2 class="page-title">Streaming services &amp; prices${ca ? " in Canada" : ""}</h2>
      <p class="dek">Explore the TV channels and streaming services bringing women's basketball to fans across the U.S. and Canada. Compare subscription prices, discover free viewing options, and see how many games each service carries this week. Switch between the U.S. and Canada to find options available in your country, then select any service to view its upcoming games.</p>
      <button type="button" class="btn btn-ghost page-cta" data-open-services>${ICON.tv}${hasServices() ? "Edit my viewing options" : "My Viewing Options"}</button>${isNM() ? '<a class="btn btn-ghost page-cta" href="#guide" data-anchor>How to watch guide</a>' : ""}</div>${isNM() ? legendHTML() : ""}`;
    for (const [title, sub, fn, color] of groups) {
      const g = list.filter(fn);
      if (!g.length) continue;
      html += `${secHead(title, sub, { color })}<div class="grid plat-grid">${g.map(platformCardHTML).join("")}</div>`;
    }
    if (!list.length) html += emptyHTML("No platforms match", "Clear the search or reset the filters.");
    html += ca
      ? `<div class="notice">Prices are approximate Canadian list prices in CAD and change often. TSN is the main home for women's basketball in Canada: the WNBA, NCAA and FIBA. ESPN, FOX, CBS and other U.S. networks aren't available in Canada, so some college games have no Canadian broadcast.</div>`
      : `<div class="notice">Prices are approximate U.S. list prices and change often. Many services offer free trials. A live-TV streaming service (YouTube TV, Hulu + Live TV, Sling TV, Fubo or DirecTV Stream) can replace cable for ESPN, FS1, TNT and conference networks.</div>`;
    el.innerHTML = html;
  }

  // ---------- render orchestration ----------
  let revealNext = true;    // animate the next drawn view in (first load, switching tabs)
  let guideRevealed = false;
  function render() {
    requestAnimationFrame(() => stEdges()); // team row arrows/fades once the page is drawn
    if (isNM()) state.price = "all"; // the price filter's controls aren't on this layout; its chips do that job
    for (const v of ["home", "teams", "platforms", "feature", "more"]) $("#view-" + v).hidden = v !== state.view;
    const showHomeExtras = state.view === "home" && !state.q;
    $$("[data-home-only]").forEach((el) => { el.hidden = !showHomeExtras; });
    if (isNM()) $("#guide").hidden = state.view !== "platforms" || !!state.q; // the guide lives under Channels
    $(".site-footer").hidden = isNM() && state.view !== "more";
    $$("[data-nav]").forEach((a) => {
      const on = a.dataset.nav === state.view;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    renderChips();
    renderStats();
    mountNM(); syncBottomNav();
    if (isNM()) requestAnimationFrame(() => { nmEdges($(".nm-quick")); });
    const findEl = document.activeElement?.id === "schedFind" ? document.activeElement : null;
    const caret = findEl ? findEl.selectionStart : 0;
    if (state.view === "feature") renderFeature();
    else if (state.view === "more") renderMore();
    else if (state.view === "home") renderHome();
    if (findEl && $("#schedFind")) { const f = $("#schedFind"); f.focus({ preventScroll: true }); f.setSelectionRange(caret, caret); renderSuggest(); }
    else if (state.view === "teams") renderTeams();
    else renderPlatforms();
    if ($("#modal").hidden) document.title = state.view === "more" && morePage === "news" ? "Women's Basketball News | The Tip-Off" : state.view === "feature" ? (FEATURES[featurePage]?.title || BASE_TITLE) : VIEW_TITLES[state.view];
    if (!state.loading && state.view === "home") requestAnimationFrame(() => { watchSchedule(); flushBeam(); ensureFavSchedules(); loadLastNight(); });
    queuePill();
    if (revealNext && !state.loading) {
      revealNext = false;
      fx("reveal", $("#view-" + state.view));
      if (!guideRevealed && state.view === "home") { guideRevealed = true; fx("reveal", $("#guide")); }    }
    requestAnimationFrame(() => { updateAllArrows(); updateBrand(); });
    renderTicker();
  }

  let chipsOpen = false;
  function closeChips() { if (!chipsOpen) return; chipsOpen = false; renderChips(); $("[data-chips-more]")?.focus(); }
  function renderChips() {
    const chips = [["all", "All leagues", ""], ...Object.values(LEAGUES).map((l) => [l.id, l.name, l.color])];
    $("#leagueChips").innerHTML = chips.map(([id, name, c]) =>
      `<button type="button" class="chip" data-league="${id}" aria-pressed="${state.league === id}"${c ? ` style="--c:${c}"` : ""}>${c ? '<span class="dot" aria-hidden="true"></span>' : ""}${id === "all" ? `All<span class="chip-long"> leagues</span>` : esc(name)}</button>`).join("")
      + `<button type="button" class="chip chip-more" data-chips-more aria-expanded="${chipsOpen}" aria-controls="chipPanel">+${chips.length - 2}<span class="sr-only"> more leagues</span></button>`
      + (chipsOpen ? `<div class="chip-panel" id="chipPanel" role="dialog" aria-label="More leagues">
          <div class="cp-head"><span>More leagues</span><button type="button" class="cp-x" data-chips-close aria-label="Close more leagues"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
          <div class="cp-grid">${chips.slice(2).map(([id, name, c]) => `<button type="button" class="chip" data-league="${id}" aria-pressed="${state.league === id}" style="--c:${c}"><span class="dot" aria-hidden="true"></span>${esc(name)}</button>`).join("")}</div>
        </div>` : "");
    $$("#priceSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.price === state.price)));
    $$("#regionSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.region === state.region)));
    const ft = $("#filterToggle");
    if (ft) {
      const bits = [state.price !== "all" && { free: "Free", paid: "Paid", mine: "My Services" }[state.price], state.region === "ca" && "CA"].filter(Boolean);
      ft.querySelector("span").textContent = bits.length ? `Filters · ${bits.join(", ")}` : "Filters";
      ft.classList.toggle("is-set", bits.length > 0);
    }
    fx("thumb", $("#priceSeg")); fx("thumb", $("#regionSeg"));
    document.documentElement.dataset.region = state.region;
  }

  function updateArrows(row) {
    const shelf = row.querySelector(".shelf");
    if (!shelf) return;
    const max = shelf.scrollWidth - shelf.clientWidth;
    row.querySelector(".shelf-arrow.prev")?.classList.toggle("can", shelf.scrollLeft > 4);
    row.querySelector(".shelf-arrow.next")?.classList.toggle("can", shelf.scrollLeft < max - 4);
  }
  const updateAllArrows = () => $$(".row").forEach(updateArrows);
  document.addEventListener("scroll", (e) => {
    if (e.target.classList?.contains("shelf")) updateArrows(e.target.parentElement);
  }, true);
  const placeThumbs = () => { fx("thumb", $("#priceSeg"), { animate: false }); fx("thumb", $("#regionSeg"), { animate: false }); };
  window.addEventListener("resize", () => requestAnimationFrame(() => { updateAllArrows(); placeThumbs(); }));
  document.fonts?.ready.then(placeThumbs);

  // ---------- league-aware logo ----------
  // The header pin (and tab icon) switch to a league's own ball. Leagues without one use the main ball.
  const BRAND = {
    default: { pin: "assets/brand/tipoff-pin.png", icon: "assets/brand/favicon-64.png?v=4" },
    ncaa: { pin: "assets/brand/tipoff-pin-ncaa.png", icon: "assets/brand/favicon-ncaa.png?v=2" },
    unrivaled: { pin: "assets/brand/tipoff-pin-unrivaled.png", icon: "assets/brand/favicon-unrivaled.png?v=2" },
    fiba: { pin: "assets/brand/tipoff-pin-fiba.png", icon: "assets/brand/favicon-fiba.png?v=2" },
    upshot: { pin: "assets/brand/tipoff-pin-fiba.png", icon: "assets/brand/favicon-fiba.png?v=2" }, // shares the panelled ball
  };
  for (const b of Object.values(BRAND)) { const i = new Image(); i.src = b.pin; } // preload so swaps are instant
  let brandModalLeague = null, brandNow = "default", brandTimer;

  function scrollLeague() {
    const probe = innerHeight * 0.42;
    for (const el of $$("[data-brand-league]")) {
      if (el.closest("[hidden]")) continue;
      const r = el.getBoundingClientRect();
      if (!r.height) continue; // hidden at this screen size (phone-only / desktop-only rows)
      if (r.top <= probe && r.bottom >= probe) {
        if (el.dataset.brandLeague !== "mixed") return el.dataset.brandLeague;
        // A row with several leagues (phones' single "Coming up" row): follow the card nearest the middle.
        let best = null, bestD = Infinity;
        for (const c of $$("[data-card-league]", el)) {
          const cr = c.getBoundingClientRect();
          const d = Math.abs(cr.left + cr.width / 2 - innerWidth / 2);
          if (d < bestD) { bestD = d; best = c.dataset.cardLeague; }
        }
        return best;
      }
    }
    return null;
  }
  function updateBrand() {
    const league = (!$("#modal").hidden && brandModalLeague) || (state.league !== "all" ? state.league : scrollLeague());
    const key = BRAND[league] ? league : "default";
    if (key === brandNow) return;
    brandNow = key;
    const pin = $("#topbar [data-brand-pin]");
    const icon = $('link[rel="icon"]');
    if (icon) icon.href = BRAND[key].icon;
    pin.dataset.league = key;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { pin.src = BRAND[key].pin; return; }
    clearTimeout(brandTimer);
    pin.classList.add("swapping");
    brandTimer = setTimeout(() => { pin.src = BRAND[key].pin; pin.classList.remove("swapping"); }, 160);
  }
  let brandRaf = 0;
  // Capture phase so sideways scrolling inside a row counts too, not just scrolling the page.
  document.addEventListener("scroll", () => {
    if (brandRaf) return;
    brandRaf = requestAnimationFrame(() => { brandRaf = 0; updateBrand(); });
  }, { passive: true, capture: true });

  // ---------- modal ----------
  let lastFocus = null;
  let closeToken = 0;
  function openModal(html, title) {
    closeToken++;
    modalFresh = $("#modal").hidden;
    // Undo any closing animation still on the pop-up, so it always opens fully visible.
    fx("stopOut");
    for (const el of [$(".modal-sheet"), $(".modal-backdrop")]) { el.style.removeProperty("opacity"); el.style.removeProperty("transform"); }
    if ($("#modal").hidden) lastFocus = document.activeElement;
    $("#modalBody").innerHTML = html;
    $("#modal").hidden = false;
    document.body.style.overflow = "hidden";
    $(".modal-sheet").scrollTop = 0;
    if (title) document.title = `${title} | ${SITE}`;
    $(".modal-close").focus({ preventScroll: true });
  }
  function closeModal() {
    if ($("#modal").hidden) return;
    freeConf = "";
    const token = ++closeToken;
    const out = fx("modalOut", $(".modal-sheet"), $(".modal-backdrop"));
    if (out) out.then(() => { if (token === closeToken) finishClose(); });
    else finishClose();
  }
  function finishClose() {
    if ($("#modal").hidden) return;
    $("#modal").hidden = true;
    document.body.style.overflow = "";
    document.title = VIEW_TITLES[state.view];
    brandModalLeague = null; modalKind = null; updateBrand();
    if (modalPushed && location.hash === modalUrlHash) {
      modalPushed = false; skipNextRoute = true;
      setTimeout(() => { skipNextRoute = false; }, 600);
      history.back();
    } else {
      modalPushed = false;
      setHash(viewHash());
    }
    if (lastFocus && document.contains(lastFocus) && !lastFocus.closest("#ticker")) lastFocus.focus({ preventScroll: true });
    else if (lastFocus?.closest?.("#ticker")) lastFocus.blur();
    lastFocus = null;
    flushBeam();
    queuePill();
  }
  // Keep keyboard focus inside the dialog.
  $("#modal").addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = $$('a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])', $(".modal-sheet")).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  function setHash(h) {
    const url = location.pathname + location.search + (h ? "#" + h : "");
    history.replaceState(null, "", url);
  }
  // Pop-ups get their own step in the browser history, so the phone's Back button (or swipe) closes
  // them instead of leaving the site. Switching from one pop-up to another reuses the same step.
  let modalPushed = false;    // the open pop-up owns a history step that Back should undo
  let modalFresh = false;     // this open started from a closed pop-up
  let modalUrlHash = "";      // the address the pop-up set, to tell if someone navigated away meanwhile
  let openVia = "";           // "nav": the address already changed (a link, Back/Forward); "load": arrived on this link
  let skipNextRoute = false;  // ignore the hashchange caused by our own history.back()
  function modalHash(h) {
    const url = location.pathname + location.search + "#" + h;
    if (openVia) { modalPushed = openVia === "nav"; openVia = ""; history.replaceState(null, "", url); }
    else if (($("#modal").hidden || modalFresh) && !modalPushed) { history.pushState(null, "", url); modalPushed = true; }
    else history.replaceState(null, "", url);
    modalUrlHash = location.hash;
  }

  function watchListHTML(platforms, expected, regionNote = "") {
    const noteHTML = regionNote ? `<p class="region-note"><span class="region-flag">Canada</span>${esc(regionNote)}</p>` : "";
    if (!platforms.length) return state.region === "ca"
      ? `<div class="verdict unknown">${ICON.info}<div>No Canadian broadcast listed<small>${esc(regionNote || "We haven't found a channel for this one in Canada yet.")}</small></div></div>`
      : `<div class="verdict unknown">${ICON.info}<div>No broadcast listed yet<small>Channels are often added a few days before tip-off. Check back closer to game day.</small></div></div>`;
    const pi = priceInfo(platforms);
    const cov = myCoverage();
    const mineList = pi.kind !== "free" && hasServices() ? platforms.filter((p) => cov.has(p.id)) : [];
    const pickPrompt = hasServices() ? "" : ` <button type="button" class="inline-link" data-open-services>Pick your services</button> to see if you already have one.`;
    const verdict = mineList.length
      ? `<div class="verdict mine">${ICON.check}<div>Included in your services<small>Watch on ${esc(mineList.map((p) => p.name).join(", "))}. <button type="button" class="inline-link" data-open-services>Edit my services</button></small></div></div>`
      : pi.kind === "free"
      ? `<div class="verdict free">${ICON.check}<div>You can watch this for free<small>On ${esc(pi.free.map((p) => p.name).join(", "))}.${pi.free.some((p) => p.access === "antenna") ? " Broadcast channels are free with an antenna, and often stream free in their apps." : ""}</small></div></div>`
      : pi.kind === "paid"
        ? `<div class="verdict paid">${ICON.card}<div>Subscription needed<small>No free option is listed for this ${expected ? "event" : "game"}. Many services offer a free trial.${hasServices() ? " None of your services carry it." : pickPrompt}</small></div></div>`
        : `<div class="verdict unknown">${ICON.info}<div>Check the broadcaster<small>We don't have pricing for this channel yet.</small></div></div>`;
    const rows = platforms.map((p) => `<div class="watch">
        <div class="wn">${esc(p.name)} <span class="access ${p.access}">${esc(p.access === "unknown" ? "Unknown" : ACCESS_LABEL[p.access])}</span>${p.access !== "free" && cov.has(p.id) ? `<span class="access mine">${ICON.check}You have this</span>` : ""}</div>
        <div class="wnote">${esc(p.note)}</div>
        ${p.url ? `<a class="btn btn-ghost wbtn" href="${esc(p.url)}" target="_blank" rel="noopener">Watch on ${esc(p.name)} ${ICON.ext}</a>` : ""}
      </div>`).join("");
    return verdict + noteHTML + `<h3>Where to watch${state.region === "ca" ? " in Canada" : ""}</h3><div class="watch-list">${rows}</div>`;
  }

  // ---------- my services picker ----------
  const upcomingReal = () => state.games.filter((g) => !g.tba && g.state !== "post");
  /** How many upcoming games a set of services unlocks (free streams included). */
  function countWatchable(ids) {
    const cov = new Set(servicesFor(state.region).filter((s) => ids.has(s.id)).flatMap((s) => s.covers));
    return upcomingReal().filter((g) => canWatch(g, cov)).length;
  }
  function servicesHTML() {
    const list = servicesFor(state.region);
    const games = upcomingReal();
    const row = (s) => {
      const cov = new Set(s.covers);
      const n = games.filter((g) => g.platforms.some((p) => cov.has(p.id))).length;
      return `<label class="svc">
        <input type="checkbox" name="svc" value="${esc(s.id)}"${state.mine.has(s.id) ? " checked" : ""} />
        <span class="svc-box" aria-hidden="true">${ICON.check}</span>
        <span class="svc-text"><b>${esc(s.name)}</b><small>${esc(s.hint)}</small></span>
        <span class="svc-n">${n ? plural(n, "game") : "No games"}<small>next ${DAYS_AHEAD} days</small></span>
      </label>`;
    };
    const group = (id, title) => {
      const items = list.filter((s) => s.group === id);
      return items.length ? `<fieldset class="svc-group"><legend>${title}</legend>${items.map(row).join("")}</fieldset>` : "";
    };
    const n = countWatchable(state.mine);
    return `<div class="m-hero picker-hero svc-hero">
        <p class="kicker">My Viewing Options</p>
        <h2 class="m-title" id="modalTitle">See the games you can watch with the services you already have.</h2>
        <p class="picker-dek">Tick the TV and streaming services you already have, and The Tip-Off will show the games you can watch without paying for anything new. Free streams like YouTube are always included. Your picks are saved on this device only.</p>
      </div>
      <form class="m-body picker-body" id="svcForm">
        ${group("tv", state.region === "ca" ? "TV" : "TV &amp; live TV")}
        ${group("stream", "Streaming")}
        <div class="svc-actions">
          <button type="submit" class="btn btn-primary" data-svc-count>${svcButtonLabel(n)}</button>
          <button type="button" class="btn btn-ghost" data-svc-clear>Clear all</button>
        </div>
        <p class="m-small">Coverage is approximate. Channel lineups vary by plan, and blackouts can apply. ${state.region === "ca" ? "Showing Canadian services. Switch to US for U.S. services." : "Showing U.S. services. Switch to CA for Canadian services."}</p>
      </form>`;
  }
  const svcButtonLabel = (n) => `Show my ${plural(n, "game")}`;
  function openServices() {
    if (state.loading) { state.pendingOpen = { type: "services" }; return true; }
    brandModalLeague = null;
    openModal(servicesHTML(), "My Viewing Options: Women's Basketball Games You Can Watch");
    fx("sequence", $$("#svcForm .svc"));
    modalKind = "services";
    modalHash("services");
    updateBrand();
    return true;
  }
  const checkedServices = () => new Set($$('#svcForm input[name="svc"]:checked').map((i) => i.value));
  document.addEventListener("change", (e) => {
    if (e.target.name !== "svc") return;
    const btn = $("[data-svc-count]");
    if (!btn) return;
    const from = Number(btn.dataset.n ?? countWatchable(state.mine)), to = countWatchable(checkedServices());
    btn.dataset.n = to;
    fx("pop", e.target.nextElementSibling, 1.18);
    if (window.FX) fx("count", from, to, (n) => { btn.textContent = svcButtonLabel(n); });
    else btn.textContent = svcButtonLabel(to);
  });
  document.addEventListener("submit", (e) => {
    if (e.target.id !== "svcForm") return;
    e.preventDefault();
    const picked = checkedServices();
    for (const s of servicesFor(state.region)) picked.has(s.id) ? state.mine.add(s.id) : state.mine.delete(s.id);
    saveMine();
    if (isNM()) quick = hasServices() ? "svc" : quick === "svc" ? "" : quick;
    else if (hasServices()) state.price = "mine";
    else if (state.price === "mine") state.price = "all";
    closeModal();
    if (state.view === "teams") location.hash = "#home"; else render();
    toast(hasServices() ? "Showing games you can watch" : "Services cleared");
  });

  // ---------- add to calendar ----------
  const GAME_HOURS = 2; // calendar events block two hours from tip-off
  const siteURL = () => location.origin + location.pathname;
  const calStamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const canCalendar = (g) => !g.tba && g.timeValid !== false && g.state !== "post";
  function calEvent(g) {
    const matchup = g.away ? `${g.away.short} ${g.neutral ? "vs." : "at"} ${g.home.short}` : g.title;
    const chans = g.platforms.map((p) => p.name);
    const where = g.platforms.length
      ? g.platforms.map((p) => `${p.name} (${p.access === "unknown" ? "check provider" : ACCESS_LABEL[p.access]})`).join(", ")
      : "Channel not announced yet";
    const url = `${siteURL()}#game/${encodeURIComponent(g.id)}`;
    return {
      uid: g.id, url, start: g.date, end: new Date(+g.date + GAME_HOURS * 3600000),
      title: `${matchup}${chans.length ? ` · ${chans.slice(0, 2).join(", ")}` : ""}`,
      location: [g.venue, g.city].filter(Boolean).join(", "),
      details: `${LEAGUES[g.league].name}${showcaseName(g) ? ` · ${showcaseName(g)}` : ""}\nWhere to watch${state.region === "ca" ? " in Canada" : ""}: ${where}\n\nChannels can change close to game day. Latest: ${url}`,
    };
  }
  function googleCalURL(e) {
    const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${calStamp(e.start)}/${calStamp(e.end)}`, details: e.details, location: e.location });
    return `https://calendar.google.com/calendar/render?${q}`;
  }
  function outlookCalURL(e) {
    const q = new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: e.title, startdt: e.start.toISOString(), enddt: e.end.toISOString(), body: e.details, location: e.location });
    return `https://outlook.live.com/calendar/0/deeplink/compose?${q}`;
  }
  const icsEsc = (s) => String(s).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, (c) => "\\" + c);
  /** iCalendar lines may be at most 75 bytes; longer ones continue on a line starting with a space. */
  function icsFold(line) {
    const enc = new TextEncoder();
    let out = "", n = 0;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (n + b > 74) { out += "\r\n "; n = 1; }
      out += ch; n += b;
    }
    return out;
  }
  function icsFile(events, calName) {
    const stamp = calStamp(new Date());
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Tip-Off//Women's Basketball//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${icsEsc(calName)}`];
    for (const e of events) {
      lines.push("BEGIN:VEVENT", `UID:${icsEsc(e.uid)}@the-tip-off`, `DTSTAMP:${stamp}`, `DTSTART:${calStamp(e.start)}`, `DTEND:${calStamp(e.end)}`,
        `SUMMARY:${icsEsc(e.title)}`, `DESCRIPTION:${icsEsc(e.details)}`, `URL:${e.url}`);
      if (e.location) lines.push(`LOCATION:${icsEsc(e.location)}`);
      lines.push("END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    return lines.map(icsFold).join("\r\n") + "\r\n";
  }
  function downloadICS(games, calName, fileName) {
    const blob = new Blob([icsFile(games.map(calEvent), calName)], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".ics";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  /** "Add to calendar" menu for one game: Google and Outlook links, or an .ics file for Apple Calendar and others. */
  function calMenuHTML(g) {
    if (!canCalendar(g)) return "";
    const e = calEvent(g);
    return `<details class="cal-menu">
      <summary class="btn btn-ghost">${ICON.cal}Add to calendar</summary>
      <div class="cal-pop" role="menu">
        <a role="menuitem" href="${esc(googleCalURL(e))}" target="_blank" rel="noopener">Google Calendar ${ICON.ext}</a>
        <a role="menuitem" href="${esc(outlookCalURL(e))}" target="_blank" rel="noopener">Outlook.com ${ICON.ext}</a>
        <button type="button" role="menuitem" data-ics="${esc(g.id)}">Apple Calendar or other <small>.ics file</small></button>
      </div>
    </details>`;
  }
  document.addEventListener("toggle", (e) => {
    if (e.target.classList?.contains("cal-menu") && e.target.open) fx("grow", e.target.querySelector(".cal-pop"));
  }, true);
  // Close an open calendar menu when clicking anywhere else.
  document.addEventListener("click", (e) => {
    for (const d of $$(".cal-menu[open]")) if (!d.contains(e.target) || e.target.closest(".cal-pop a, .cal-pop button")) d.open = false;
  });

  // ---------- free-games picker ----------
  let freeLeague = "all";
  let freeConf = "";  // set only when opened from the Schedule's free box
  let modalKind = null; // "free" while the picker is showing
  function freePickerHTML() {
    const all = freeGames().filter((g) => !freeConf || inConf(g, freeConf));
    const leagues = Object.values(LEAGUES).filter((l) => all.some((g) => g.league === l.id));
    if (freeLeague !== "all" && !leagues.some((l) => l.id === freeLeague)) freeLeague = "all";
    const games = all.filter((g) => freeLeague === "all" || g.league === freeLeague);
    const byDay = new Map();
    for (const g of games) {
      const k = dayKey(g.date);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(g);
    }
    const chips = leagues.length > 1
      ? `<div class="picker-chips" role="group" aria-label="Filter free games by league">
          <button type="button" class="chip" data-free-league="all" aria-pressed="${freeLeague === "all"}">All <em>${all.length}</em></button>
          ${leagues.map((l) => `<button type="button" class="chip" data-free-league="${l.id}" aria-pressed="${freeLeague === l.id}" style="--c:${l.color}"><span class="dot" aria-hidden="true"></span>${esc(l.short)} <em>${all.filter((g) => g.league === l.id).length}</em></button>`).join("")}
        </div>` : "";
    const fullDay = (d) => d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    const days = [...byDay].map(([k, list]) => `<h3>${esc(["Today", "Tomorrow"].includes(dayLabel(new Date(k))) ? `${dayLabel(new Date(k))} · ${fullDay(new Date(k))}` : fullDay(new Date(k)))} <span class="picker-count">${plural(list.length, "game")}</span></h3>
        <div class="sched">${list.map((g) => schedItemHTML(g, { dayed: true })).join("")}</div>`).join("");
    return `<div class="m-hero picker-hero">
        <h2 class="m-title" id="modalTitle">Free to Watch</h2>
        <p class="picker-dek">Discover games you can watch for free over the next ${DAYS_AHEAD} days, from today's matchups to upcoming games. No subscription required, just free streams or over-the-air broadcast channels.</p>
        <p class="picker-dek picker-tz">Times in ${esc(tzName())}.</p>
        ${chips}
      </div>
      <div class="m-body picker-body">${games.length ? days : `<div class="notice" style="margin:0">No free games in the next ${DAYS_AHEAD} days right now. Check back soon, since channels are added closer to game day.</div>`}
        <p class="m-small">Free means at least one option needs no subscription. Tap a game to see every way to watch it.</p>
      </div>`;
  }
  // ---------- big-games picker ----------
  /**
   * A big game is Top 25 vs. Top 25, or a ranked team on national TV. Ranked-vs-unranked games off
   * national TV, and unranked-vs-unranked games, don't count. College is the only league with rankings,
   * so other leagues (the WNBA) count on national TV alone. National TV is judged on the U.S. listing,
   * since that's what marks a game as marquee, so the list is the same whichever region is selected.
   */
  const onNationalTV = (g) => (g.us || g.platforms).some((p) => NATIONAL.has(p.id));
  function bigTier(g) {
    if (!g.away) return null;
    const a = g.away.rank, h = g.home.rank;
    if (a && h && a <= 10 && h <= 10) return { id: "top10", label: "Top 10 clash" };
    if (a && h) return { id: "both", label: "Both ranked" };
    if (showcaseName(g)) return { id: "event", label: showcaseName(g) };
    if (onNationalTV(g) && (a || h || g.league !== "ncaa")) return { id: "tv", label: "National TV" };
    return null;
  }
  const bigGames = () => state.games
    .filter((g) => !g.tba && g.state !== "post" && bigTier(g) && (state.league === "all" || g.league === state.league))
    .sort((a, b) => a.date - b.date);
  function bigPickerHTML() {
    const games = bigGames();
    const byDay = new Map();
    for (const g of games) {
      const k = dayKey(g.date);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(g);
    }
    // Within each day: in tip-off order.
    for (const list of byDay.values()) list.sort((x, y) => x.date - y.date);
    const fullDay = (d) => d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    const days = [...byDay].map(([k, list]) => `<h3>${esc(["Today", "Tomorrow"].includes(dayLabel(new Date(k))) ? `${dayLabel(new Date(k))} · ${fullDay(new Date(k))}` : fullDay(new Date(k)))} <span class="picker-count">${plural(list.length, "game")}</span></h3>
        <div class="sched">${list.map((g) => schedItemHTML(g, { tag: true })).join("")}</div>`).join("");
    return `<div class="m-hero picker-hero big-hero">
        <h2 class="m-title" id="modalTitle">Must-Watch Games</h2>
        <p class="picker-dek">Your guide to the biggest games over the next 10 days, featuring Top 25 showdowns, marquee events, and nationally televised games featuring ranked teams. Catch the best teams and biggest stars, with each day's games listed by tip-off time.</p>
        <p class="picker-dek picker-tz">Times in ${esc(tzName())}.</p>
      </div>
      <div class="m-body picker-body">${games.length ? days : `<div class="notice" style="margin:0">No must-watch games in the next ${DAYS_AHEAD} days right now. Check back soon.</div>`}
        <p class="m-small">Rankings are the AP Top 25 for college. More games with a ranked team are in the Ranked Teams in Action row on the home page. Tap a game to see every way to watch it.</p>
      </div>`;
  }
  // ---------- a row's "See all" list ----------
  let openRowKey = null;
  function rowPickerHTML(key) {
    const row = rowLists.get(key);
    if (!row) return "";
    const byDay = new Map();
    for (const g of [...row.games].sort((x, y) => x.date - y.date)) {
      const k = g.tba ? "tba" : dayKey(g.date);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(g);
    }
    const days = [...byDay].map(([k, list]) => `<h3>${k === "tba" ? "Dates to be announced" : esc(dayLabel(new Date(k), "long"))} <span class="picker-count">${plural(list.length, "game")}</span></h3>
        <div class="sched">${list.map((g) => schedItemHTML(g, { dayed: true })).join("")}</div>`).join("");
    return `<div class="m-hero picker-hero row-hero"${row.color ? ` style="--c:${row.color}"` : ""}>
        <h2 class="m-title" id="modalTitle">${esc(row.title)}</h2>
        <p class="picker-dek">${plural(row.games.length, "game")}${row.sub ? ` · ${esc(row.sub)}` : ""}. Times in ${esc(tzName())}.</p>
      </div>
      <div class="m-body picker-body">${days}
        <p class="m-small">Tap a game to see every way to watch it.</p>
      </div>`;
  }
  function openRow(key, { keepScroll = false } = {}) {
    if (state.loading) { state.pendingOpen = { type: "row", id: key }; return true; }
    if (!rowLists.has(key) && !$("#view-home").innerHTML) renderHome();
    const html = rowPickerHTML(key);
    if (!html) return false;
    const sheet = $(".modal-sheet"), y = keepScroll ? sheet.scrollTop : 0;
    brandModalLeague = null;
    openModal(html, `${rowLists.get(key).title}: Women's Basketball Games`);
    if (!keepScroll) fx("sequence", $$("#modalBody .sched-item"));
    modalKind = "row"; openRowKey = key;
    if (keepScroll) sheet.scrollTop = y;
    modalHash("row/" + key);
    updateBrand();
    return true;
  }

  function openBigPicker({ keepScroll = false } = {}) {
    if (state.loading) { state.pendingOpen = { type: "big" }; return true; }
    const sheet = $(".modal-sheet"), y = keepScroll ? sheet.scrollTop : 0;
    brandModalLeague = null;
    openModal(bigPickerHTML(), "Must-Watch Women's Basketball Games");
    if (!keepScroll) fx("sequence", $$("#modalBody .sched-item"));
    modalKind = "big";
    if (keepScroll) sheet.scrollTop = y;
    modalHash("big");
    updateBrand();
    return true;
  }

  function openFreePicker({ keepScroll = false } = {}) {
    if (state.loading) { state.pendingOpen = { type: "free" }; return true; }
    const sheet = $(".modal-sheet"), y = keepScroll ? sheet.scrollTop : 0;
    brandModalLeague = null;
    openModal(freePickerHTML(), "Free Women's Basketball Games to Watch");
    if (!keepScroll) fx("sequence", $$("#modalBody .sched-item"));
    modalKind = "free";
    if (keepScroll) sheet.scrollTop = y;
    modalHash("free");
    updateBrand();
    return true;
  }

  function openGame(id, { back = false } = {}) {
    const g = gameById.get(id) || state.games.find((x) => x.id === id);
    if (!g) return false;
    gameById.set(g.id, g);
    const lg = LEAGUES[g.league];
    let top;
    if (g.away) {
      // Each team: logo + name open its schedule; a small Follow button sits under the name.
      const side = (t) => {
        const key = t.id ? `${g.league}:${t.id}` : "";
        const short = t.short || t.name, mascot = t.short && t.name.startsWith(t.short + " ") ? t.name.slice(t.short.length).trim() : "";
        const face = `${logoHTML(t)}<div class="nm">${t.rank ? `<span class="rk">${t.rank}</span>` : ""}${esc(short)}</div>${mascot ? `<div class="m-mascot">${esc(mascot)}</div>` : ""}`;
        return `<div class="m-team">${key ? `<button type="button" class="m-team-link" data-team="${esc(key)}" aria-label="${esc(t.name)} schedule" title="See the ${esc(t.short || t.name)} schedule">${face}</button>` : face}${g.state !== "pre" && t.score !== "" ? `<div class="sc">${esc(t.score)}</div>` : ""}${key && teamByKey.has(key) ? favButton(key, t.short || t.name, true) : ""}</div>`;
      };
      top = `<h2 class="sr-only" id="modalTitle">${esc(matchupLabel(g))}</h2><div class="m-matchup">${side(g.away)}<div class="m-vs" aria-hidden="true">${g.neutral ? "vs." : "at"}</div>${side(g.home)}</div>`;
    } else {
      top = `<h2 class="m-title" id="modalTitle">${esc(g.title)}</h2>${g.id === "wnba-2027-open" ? "" : `<div class="m-when">${esc(g.subtitle || "")}</div>`}`;
    }
    const when = g.state === "in" ? `<span class="live-badge">LIVE</span> ${esc(g.statusText)}` : g.state === "post" ? esc(g.statusText || "Final") : esc(whenLabel(g, "long"));
    const place = [g.venue, g.city].filter(Boolean).join(" · ");
    const html = `<div class="m-hero" style="${artBackground(g)}">
        <span class="eyebrow" style="--c:${lg.color};justify-content:center"><span class="league-tag">${esc(lg.name)}</span></span>
        ${showcaseName(g) ? `<div class="m-event-line">${ICON.trophy || ""}${esc(showcaseName(g))}</div>` : ""}
        ${top}
        <div class="m-when"><strong>${when}</strong>${place ? esc(place) : ""}${g.note && !showcaseName(g) ? `<div>${esc(g.note)}</div>` : ""}</div>
      </div>
      <div class="m-body">
        ${back === "free" ? `<button type="button" class="btn btn-ghost picker-back" data-open-free>${ICON.left}All free games</button>` : ""}
        ${back === "big" ? `<button type="button" class="btn btn-ghost picker-back" data-open-big>${ICON.left}All must-watch games</button>` : ""}
        ${back === "row" && rowLists.has(openRowKey) ? `<button type="button" class="btn btn-ghost picker-back" data-open-row="${esc(openRowKey)}">${ICON.left}All ${esc(rowLists.get(openRowKey).title)}</button>` : ""}
        ${g.id === "wnba-2027-open" ? `<div class="w27-cards">${wnba27Games().sort((a, b) => a.date - b.date).map(cardHTML).join("")}</div>` : watchListHTML(g.platforms, g.expected, g.regionNote)}
        ${g.expected ? `<p class="m-small">These are the channels expected under the league's TV deal. Exact channels for each game are confirmed closer to the date.</p>` : ""}
        <div class="m-foot">
          ${calMenuHTML(g)}
          <button type="button" class="btn btn-ghost" data-share>${ICON.share}Share</button>
          ${g.link ? `<a class="btn btn-ghost" href="${esc(g.link)}" target="_blank" rel="noopener">Game details ${ICON.ext}</a>` : ""}
        </div>
        <p class="m-small">Prices are approximate. Blackouts and regional restrictions may apply.</p>
      </div>`;
    brandModalLeague = g.league;
    openModal(html, `${matchupLabel(g)}: Where to Watch`);
    // New phone layout: the first "Watch on …" button goes to the top of the card (tap 2 = the stream).
    if (isNM()) {
      const first = $("#modalBody .watch .wbtn"), body = $("#modalBody .m-body");
      if (first && body) {
        const p = first.cloneNode(true); p.classList.remove("btn-ghost"); p.classList.add("btn-primary", "nm-watch");
        const back = body.querySelector(":scope > .picker-back");
        back ? back.after(p) : body.prepend(p);
      }
    }
    fx("sequence", $$("#modalBody .verdict, #modalBody .watch"));
    modalKind = null;
    updateBrand();
    modalHash("game/" + encodeURIComponent(g.id));
    return true;
  }

  /** The follow/unfollow toggle. With a team name it reads "Follow UConn" / "Following UConn". */
  function favButton(key, name = "", compact = false) {
    const on = state.favs.has(key);
    const label = compact || !name ? (on ? "Following" : "Follow") : (on ? `Following ${name}` : `Follow ${name}`);
    const aria = on ? `Following ${name || "this team"}. Tap to unfollow.` : `Follow ${name || "this team"}`;
    return `<button type="button" class="btn btn-ghost ${compact ? "m-fav " : ""}${on ? "is-on" : ""}" data-fav="${esc(key)}"${name ? ` data-fav-name="${esc(name)}"` : ""}${compact ? " data-fav-compact" : ""} aria-pressed="${on}" aria-label="${esc(aria)}">${ICON.star}${esc(label)}</button>`;
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ts-view]"); if (!b) return;
    const body = b.closest(".m-body"); if (!body?._tsViews) return;
    body.querySelectorAll("[data-ts-view]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    $("#tsList").innerHTML = body._tsViews[b.dataset.tsView];
  });
  async function openTeam(key) {
    const t = teamByKey.get(key) || state.teams.find((x) => x.key === key);
    if (!t) return false;
    const lg = LEAGUES[t.league];
    const split = t.short && t.name.startsWith(t.short + " ");
    const short = split ? t.short : t.name; // WNBA short names are nicknames ("Aces"), so show the full name
    const mascot = split ? t.name.slice(t.short.length).trim() : "";
    const head = `<div class="tsb" style="--tc:${hex(t.color)}">
        <div class="tsb-top">
          ${t.logo ? `<img class="tsb-mark" src="${esc(t.logo)}" alt="" aria-hidden="true">` : ""}
          <div class="tsb-logo">${logoHTML(t, { size: 64 })}</div>
          <div class="tsb-id"><h2 class="tsb-name" id="modalTitle" data-team-title="${esc(key)}">${esc(short)}</h2>
            <p class="tsb-sub">${[mascot, lg.name].filter(Boolean).map(esc).join(" · ")}</p></div>
        </div>
        <div class="tsb-band" id="tsbBand" hidden></div>
        <div class="tsb-actions">${favButton(key)}<button type="button" class="btn btn-ghost" data-share>${ICON.share}Share</button></div>
      </div>`;
    const docTitle = `${t.name} Schedule & Where to Watch`;
    brandModalLeague = t.league;
    modalHash("team/" + encodeURIComponent(key));

    if (!t.espnId) {
      const plats = state.region === "ca"
        ? lg.platformsCA.map((id) => platformById(id, "ca")).filter(Boolean)
        : dedupePlatforms(lg.platforms.map((id) => PLATFORMS.find((p) => p.id === id).name));
      const caNote = state.region === "ca" && t.league === "unrivaled" ? "Unrivaled hasn't announced a Canadian broadcaster for 2027. TSN+ carried it in Canada in 2025." : "";
      const events = state.games.filter((g) => g.league === t.league);
      openModal(head + `<div class="m-body">
        <p class="m-small" style="margin:0 0 16px;font-size:14px;color:var(--muted)">${esc(lg.season)} Game-by-game schedules aren't published in a feed yet, so here's where ${esc(lg.name)} games usually air.</p>
        ${watchListHTML(plats, true, caNote)}
        ${events.length ? `<h3>Announced</h3><div class="sched">${events.map(schedItemHTML).join("")}</div>` : ""}
      </div>`, docTitle);
      updateBrand();
      return true;
    }

    queueMicrotask(updateBrand);
    openModal(head + `<div class="m-body"><h3>Schedule</h3><div class="skel" style="height:64px;margin-bottom:8px"></div><div class="skel" style="height:64px;margin-bottom:8px"></div><div class="skel" style="height:64px"></div></div>`, docTitle);
    let games = scheduleCache.get(key);
    if (!games) {
      try {
        const j = await getJSON(`${ESPN}/${lg.espn}/teams/${t.espnId}/schedule`);
        games = (j.events || []).map((e) => parseEspnEvent(e, t.league)).filter(Boolean);
        games.meta = { record: j.team?.recordSummary || "", standing: j.team?.standingSummary || "" };
        scheduleCache.set(key, games);
      } catch { games = null; }
    }
    if ($("#modal").hidden || $("#modalTitle")?.dataset.teamTitle !== key) return true; // user moved on
    const body = $(".m-body");
    if (!games) {
      body.innerHTML = `<div class="notice" style="margin:0">Couldn't load this schedule. <button type="button" class="btn btn-ghost" data-team="${esc(key)}">Try again</button></div>`;
      return true;
    }
    const future = games.filter((g) => g.state !== "post").sort((a, b) => a.date - b.date);
    const past = games.filter((g) => g.state === "post").sort((a, b) => b.date - a.date);
    const meta = games.meta || {};
    const metaLine = [meta.record, meta.standing].filter(Boolean).join(" · ");
    void metaLine;
    {
      const cells = [];
      if (meta.record) cells.push(["Record", String(meta.record).replace(/\s*-\s*/g, "–")]);
      const st = /^(\S+)\s+in\s+(.+)$/i.exec(meta.standing || "");
      if (st) cells.push([st[2].replace(/\s+(Conference|Division)\b.*$/i, ""), st[1]]);
      const latest = future[0] || past[0];
      const meNow = latest ? (String(latest.home.id) === String(t.espnId) ? latest.home : latest.away) : null;
      if (meNow?.rank) cells.push(["AP rank", meNow.rank]);
      const band = $("#tsbBand");
      if (band && cells.length) { band.innerHTML = cells.map(([l, v]) => `<div><small>${esc(l)}</small><b>${esc(v)}</b></div>`).join(""); band.hidden = false; }
    }
    const mine = (g) => (String(g.home.id) === String(t.espnId) ? { me: g.home, op: g.away, home: true } : { me: g.away, op: g.home, home: false });
    const opLogo = (op) => op.logo || (op.id ? `https://a.espncdn.com/i/teamlogos/${t.league === "wnba" ? "wnba/500/" + String(op.abbr || "").toLowerCase() : "ncaa/500/" + op.id}.png` : "");
    const tm = (d) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const row = (g) => {
      gameById.set(g.id, g);
      const { me, op, home } = mine(g), d = g.date;
      
      let right;
      if (g.state === "post") right = `<span class="${me.winner ? "ts-w" : "ts-l"}">${me.winner ? "W" : "L"}</span> ${esc(me.score)}-${esc(op.score)}`;
      else if (g.state === "in") right = `<span class="live-badge">LIVE</span> ${esc(me.score)}-${esc(op.score)}`;
      else {
        const pi = priceInfo(g.platforms), ch = g.platforms[0];
        right = ch ? `<span class="ts-chip">${esc((pi.free[0] || ch).name)}</span><span class="ts-price ${pi.kind === "free" ? "free" : includedForMe(g) ? "mine" : "paid"}">${pi.kind === "free" ? "Free" : includedForMe(g) ? "Yours" : "Paid"}</span>` : `<span class="ts-tba">Channel TBA</span>`;
      }
      const lg = opLogo(op);
      const isNext = g === future[0] && g.state !== "post";
      const top = g.state === "post" ? right : g.state === "in" ? right : esc(tm(d));
      const under = g.state === "post" ? "Final" : g.state === "in" ? esc(g.statusText || "Live") : right;
      return `<button type="button" class="ts-row tsb-row${isNext ? " is-next" : ""}" data-game="${esc(g.id)}"><span class="ts-dt"><b>${d.getDate()}</b><i>${esc(d.toLocaleDateString([], { weekday: "short" }))}</i></span>
        <span class="ts-op"><i>${home ? "vs." : "at"}</i>${lg ? `<img src="${esc(lg)}" alt="" width="26" height="26" loading="lazy" onerror="this.style.visibility='hidden'">` : ""}<b>${op.rank ? `<span class="rk">${op.rank}</span>` : ""}${esc(op.short || op.name)}</b></span>
        <span class="ts-r"><span class="ts-top">${top}</span><span class="ts-under">${under}</span></span></button>`;
    };
    const listHTML = (arr) => {
      let mo = "", h = "";
      for (const g of arr) {
        const m = g.date.toLocaleDateString([], { month: "long", year: g.date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined });
        if (m !== mo) { mo = m; h += `<div class="ts-mo">${esc(m)}</div>`; }
        h += row(g);
      }
      return h || `<div class="notice" style="margin:12px 0 0">Nothing here yet. ${esc(lg.season)}</div>`;
    };
    const all = [...games].sort((a, b) => a.date - b.date);
    const views = { up: listHTML(future), past: listHTML(past), all: listHTML(all) };
    const first = future.length ? "up" : "past";
    const n = future[0];
    let html = "";
    void n;
    html += `<div class="ts-tabs" role="tablist">${[["up", "Upcoming"], ["past", "Results"], ["all", "All"]].map(([v, l]) =>
      `<button type="button" role="tab" data-ts-view="${v}" aria-selected="${v === first}">${l}</button>`).join("")}</div>
      <p class="ts-tz">Times in ${esc(tzName())}.</p>
      <div class="ts-list" id="tsList">${views[first]}</div>`;
    const calGames = future.filter(canCalendar);
    if (calGames.length) html += `<div class="ts-cal"><button type="button" class="linkbtn" data-ics-team="${esc(key)}">${ICON.cal}Add ${calGames.length === 1 ? "this game" : `all ${calGames.length} games`} to my calendar</button></div>`;
    body.classList.add("ts-body");
    body._tsViews = views;
    body.innerHTML = html;
    return true;
  }

  function tzName() {
    try {
      return new Intl.DateTimeFormat(undefined, { timeZoneName: "long" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value || "your time zone";
    } catch { return "your time zone"; }
  }

  function schedItemHTML(g, { tag = false, dayed = false } = {}) {
    gameById.set(g.id, g);
    const rk = (x) => (x.rank ? `<span class="rk">${x.rank}</span>` : "");
    const tier = tag ? bigTier(g) : null;
    const d = g.date;
    const dateStr = g.tba ? d.toLocaleDateString(undefined, { month: "short", year: "numeric" }) : d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const opp = g.away ? `${rk(g.away)}${esc(g.away.short)} ${g.neutral ? "vs" : "@"} ${rk(g.home)}${esc(g.home.short)}` : esc(g.title);
    const res = g.state === "post" ? `<span class="res">Final · ${esc(g.away.short)} ${esc(g.away.score)}, ${esc(g.home.short)} ${esc(g.home.score)}</span>` : "";
    const k = priceInfo(g.platforms).kind;
    const badge = g.state === "post" ? "" : k === "free" ? `<span class="access free">Free</span>`
      : includedForMe(g) ? `<span class="access mine">${ICON.check}Yours</span>` : k === "paid" ? `<span class="access paid">Paid</span>` : "";
    if (tag && g.away) {
      const opp2 = `${rk(g.away)}${esc(g.away.short)} <span class="vs">${g.neutral ? "vs." : "at"}</span> ${rk(g.home)}${esc(g.home.short)}`;
      return `<button type="button" class="sched-item mw-item" data-game="${esc(g.id)}">
      <div class="mw-top"><b class="mw-time">${esc(timeLabel(g).replace(/\s+[A-Z]{2,5}$/, ""))}</b>${tier && tier.id !== "event" ? `<span class="big-tag ${tier.id}">${esc(tier.label)}</span>` : ""}</div>
      <div class="o"><span class="mw-match">${opp2}</span>${showcaseName(g) ? `<span class="mw-ev">${esc(showcaseName(g))}</span>` : ""}${res}<div class="platform-row">${badge}${platformTags(g.platforms, 4)}</div></div>
    </button>`;
    }
    return `<button type="button" class="sched-item" data-game="${esc(g.id)}">
      <div class="d">${dayed && !g.tba ? `<b>${esc(timeLabel(g).replace(/\s+[A-Z]{2,5}$/, ""))}</b>` : `<b>${esc(dateStr)}</b>${esc(timeLabel(g))}`}</div>
      <div class="o"><span>${opp}${tier && tier.id !== "event" ? ` <span class="big-tag ${tier.id}">${esc(tier.label)}</span>` : ""}</span>${showcaseName(g) ? `<span>${eventTag(g)}</span>` : ""}${res}<div class="platform-row">${badge}${platformTags(g.platforms, 4)}</div></div>
    </button>`;
  }

  // ---------- bottom ticker ----------
  let tickerSig = "";
  function tickerGames() {
    const now = Date.now();
    const today = dayKey(new Date());
    const games = state.games.filter((g) => !g.tba && g.away && (state.league === "all" || g.league === state.league));
    const live = games.filter((g) => g.state === "in");
    const finals = games.filter((g) => g.state === "post" && dayKey(g.date) === today).sort((a, b) => b.date - a.date);
    const soon = games.filter((g) => g.state === "pre" && g.date - now < 30 * 3600000).sort((a, b) => a.date - b.date);
    // Last night's finals worth a look: your teams, upsets, thrillers, Top 25.
    const ids = new Set(games.map((g) => g.id));
    const yest = (lastNight || []).filter((g) => !ids.has(g.id) && (state.league === "all" || g.league === state.league))
      .map((g) => ({ g, tag: lastNightTag(g) })).filter((x) => x.tag)
      .sort((x, y) => y.tag.score - x.tag.score).slice(0, 15).map((x) => x.g);
    return [...live, ...finals.slice(0, 20), ...yest, ...soon.slice(0, 30)];
  }
  const tickerTeam = (t, bold) => `${t.rank ? `<span class="rk">${t.rank}</span> ` : ""}<span class="${bold ? "w" : ""}">${esc(t.abbr || t.short)}</span>`;

  function tickerGameHTML(g, focusable) {
    gameById.set(g.id, g);
    const tab = focusable ? "" : ' tabindex="-1"';
    const lgTag = state.league === "all" ? `<span class="t-tag" style="--c:${LEAGUES[g.league].color}">${esc(LEAGUES[g.league].short)}</span>` : "";
    if (g.state === "pre") {
      const when = (dayKey(g.date) === dayKey(new Date()) ? "" : g.date.toLocaleDateString(undefined, { weekday: "short" }) + " ") + timeLabel(g);
      const ch = g.platforms[0];
      return `<button type="button" class="t-item" data-game="${esc(g.id)}"${tab} aria-label="${esc(matchupLabel(g))}, ${esc(when)}">${lgTag}<b>${esc(when)}</b>
        ${tickerTeam(g.away)} ${g.neutral ? "vs" : "@"} ${tickerTeam(g.home)}
        ${ch ? `<span class="t-ch ${ch.access}">${esc(ch.name)}</span>` : ""}</button>`;
    }
    const yesterday = g.state === "post" && dayKey(g.date) < dayKey(new Date());
    const tag = yesterday ? lastNightTag(g) : null;
    const status = g.state === "in" ? `<span class="live-badge">LIVE</span><span class="t-live">${esc(g.statusText || "")}</span>`
      : yesterday ? `<span class="t-final">Last night${tag && tag.k !== "rk" ? ` · ${esc(tag.label)}` : ""}</span>` : `<span class="t-final">Final</span>`;
    const fin = g.state === "post";
    return `<button type="button" class="t-item" data-game="${esc(g.id)}"${tab} aria-label="${esc(matchupLabel(g))}: ${esc(g.away.score)} to ${esc(g.home.score)}">${lgTag}${status}
      ${tickerTeam(g.away, fin && g.away.winner)} <b>${esc(g.away.score)}</b>
      ${tickerTeam(g.home, fin && g.home.winner)} <b>${esc(g.home.score)}</b></button>`;
  }
  function tickerNewsHTML(n, focusable) {
    return `<a class="t-item t-news" href="${esc(n.url)}"${n.url.startsWith("/") ? "" : ' target="_blank" rel="noopener"'}${focusable ? "" : ' tabindex="-1"'}>
      <span class="t-tag" style="--c:${LEAGUES[n.league].color}">${esc(LEAGUES[n.league].short)}</span>${esc(n.headline)} <span class="t-arrow" aria-hidden="true">↗</span></a>`;
  }
  function renderTicker() {
    const ticker = $("#ticker");
    if (state.loading) { ticker.hidden = true; return; }
    const games = tickerGames();
    const news = (state.news || []).filter((n) => state.league === "all" || n.league === state.league);
    const sig = state.league + "|" + games.map((g) => `${g.id}:${g.state}:${g.away.score}-${g.home.score}:${g.statusText}`).join(",") + "|" + news.map((n) => n.id).join(",");
    if (sig === tickerSig) return;
    tickerSig = sig;
    ticker.hidden = false;
    const items = [];
    let ni = 0;
    games.forEach((g, i) => {
      items.push({ g });
      if ((i + 1) % 4 === 0 && ni < news.length) items.push({ n: news[ni++] });
    });
    while (ni < news.length && items.length < 12) items.push({ n: news[ni++] });
    const track = $("#tickerTrack");
    if (!items.length) {
      const lg = state.league !== "all" ? LEAGUES[state.league] : null;
      track.innerHTML = `<div class="ticker-group"><span class="t-empty">${lg ? `No ${esc(lg.name)} games or headlines right now. ${esc(lg.season)}` : "No games or headlines right now."}</span></div>`;
      track.style.animation = "none";
      return;
    }
    track.style.animation = "";
    const group = (focusable) => items.map((it) => (it.g ? tickerGameHTML(it.g, focusable) : tickerNewsHTML(it.n, focusable))).join("");
    track.innerHTML = `<div class="ticker-group">${group(true)}</div><div class="ticker-group" aria-hidden="true">${group(false)}</div>`;
    const width = track.firstElementChild.getBoundingClientRect().width;
    track.style.setProperty("--dur", Math.max(20, width / 55) + "s");
  }
  function setTickerPaused(paused) {
    $("#ticker").classList.toggle("paused", paused);
    const b = $("#tickerPause");
    b.setAttribute("aria-pressed", String(paused));
    b.setAttribute("aria-label", paused ? "Play ticker" : "Pause ticker");
    try { localStorage.setItem("fc-ticker-paused", paused ? "1" : "0"); } catch { /* storage unavailable */ }
  }
  $("#tickerPause").addEventListener("click", () => setTickerPaused(!$("#ticker").classList.contains("paused")));
  try { if (localStorage.getItem("fc-ticker-paused") === "1") setTickerPaused(true); } catch { /* storage unavailable */ }

  // ---------- toast ----------
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }
  // ---------- QR code to share the site in person ----------
  const SITE_URL = "https://thetipoffguide.com/";
  let qrLib = null;
  const loadQR = () => qrLib || (qrLib = new Promise((res, rej) => {
    const sc = document.createElement("script");
    sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    sc.onload = () => res(window.QRCode); sc.onerror = () => { qrLib = null; rej(); };
    document.head.appendChild(sc);
  }));
  async function openQR() {
    openModal(`<div class="qr-wrap">
        <h2 id="modalTitle" class="qr-title">Share The Tip-Off</h2>
        <p class="qr-sub">Point a phone camera at the code to open the site.</p>
        <div class="qr-box" id="qrBox" role="img" aria-label="QR code for thetipoffguide.com"><div class="skel" style="width:100%;height:100%"></div></div>
        <div class="qr-url">thetipoffguide.com</div>
        <div class="qr-actions"><button type="button" class="btn btn-primary" data-qr-share>${ICON.share}Share link</button><button type="button" class="btn btn-ghost" data-qr-copy>Copy link</button></div>
      </div>`, "Share The Tip-Off");
    try {
      const QR = await loadQR();
      const box = $("#qrBox"); if (!box) return;
      box.innerHTML = "";
      new QR(box, { text: SITE_URL, width: 520, height: 520, colorDark: "#0a0a0c", colorLight: "#ffffff", correctLevel: QR.CorrectLevel.M });
    } catch {
      const box = $("#qrBox"); if (box) box.innerHTML = `<span class="qr-fail">Couldn't draw the code. Share the link below instead.</span>`;
    }
  }
  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-qr-open]")) return openQR();
    if (e.target.closest("[data-qr-share]")) {
      try { if (navigator.share) { await navigator.share({ title: SITE, url: SITE_URL }); return; } } catch (err) { if (err.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(SITE_URL); toast("Link copied"); } catch {}
    }
    if (e.target.closest("[data-qr-copy]")) { try { await navigator.clipboard.writeText(SITE_URL); toast("Link copied"); } catch {} }
  });

  async function shareCurrent() {
    const url = location.href;
    const title = document.title;
    try {
      if (navigator.share && matchMedia("(hover: none)").matches) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch { /* user cancelled or clipboard blocked */ }
  }

  // ---------- routing ----------
  // #home | #teams | #platforms | #team/<key> | #game/<id>
  let keepQueryOnRoute = false;
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chipsOpen) closeChips(); });
  function route(e) {
    if (e && skipNextRoute) { skipNextRoute = false; return; }
    openVia = e ? "nav" : "load";
    const h = decodeURIComponent((location.hash || "").slice(1));
    const [head, ...rest] = h.split("/");
    const arg = rest.join("/");
    if (head === "row") {
      if (!$("#view-" + state.view).innerHTML) render();
      if (!openRow(arg)) setHash(viewHash());
      return;
    }
    if (head === "videos") {
      if (!$("#view-" + state.view).innerHTML) render();
      const go = () => { if (!arg || playW27Video(arg) === false) openW27Videos(); };
      if (state.teams.length) go(); else setTimeout(function wait() { state.teams.length ? go() : setTimeout(wait, 200); }, 200);
      return;
    }
    if (head === "season" && (rest[0] === "wnba" || rest[0] === "unrivaled")) {
      state.view = "home"; state.league = rest[0]; season = { lg: rest[0], month: "", team: rest[1] || "" };
      if (!$("#modal").hidden) { $("#modal").hidden = true; document.body.style.overflow = ""; }
      render();
      const go = (n) => { if ($("#season .ss-row") || n > 40) scrollToSeason(); else setTimeout(() => go(n + 1), 250); };
      go(0);
      return;
    }
    if (head === "featured") {
      if (!document.documentElement.classList.contains("nm") || !FEATURES[arg]) { setHash(""); return route(); }
      if (!$("#modal").hidden) { $("#modal").hidden = true; document.body.style.overflow = ""; modalPushed = false; }
      if (arg === "players-era") peOpen = true;
      featurePage = arg; state.view = "feature"; openVia = "";
      render(); window.scrollTo({ top: 0 });
      return;
    }
    if (head === "more" && isNM()) {
      if (!$("#modal").hidden) { modalPushed = false; if (state.view === "more" && morePage === (arg === "news" ? "news" : "")) return void closeModal(); $("#modal").hidden = true; document.body.style.overflow = ""; }
      state.q = ""; $("#search").value = "";
      state.view = "more"; morePage = arg === "news" ? "news" : ""; openVia = "";
      render(); window.scrollTo({ top: 0 });
      return;
    }
    if (head === "free" || head === "big" || head === "services") {
      if (!$("#view-" + state.view).innerHTML) render();
      ({ free: openFreePicker, big: openBigPicker, services: openServices })[head]();
      return;
    }
    if (head === "team" || head === "game") {
      state.pendingOpen = { type: head, id: arg };
      if (!state.loading) processPendingOpen();
      if (!$("#view-" + state.view).innerHTML) render();
      return;
    }
    openVia = "";
    const next = ["home", "teams", "platforms"].includes(head) ? head : "home";
    if (!$("#modal").hidden) {
      modalPushed = false;
      if (next === state.view) return void closeModal(); // Back from a pop-up: close it, keep the page as it was
      $("#modal").hidden = true; document.body.style.overflow = "";
    }
    if (next !== state.view && !keepQueryOnRoute) { state.q = ""; $("#search").value = ""; }
    keepQueryOnRoute = false;
    const changed = next !== state.view;
    state.view = next;
    if (changed) revealNext = true;
    render();
    if (changed) window.scrollTo({ top: 0 });
  }
  function processPendingOpen() {
    const p = state.pendingOpen;
    state.pendingOpen = null;
    if (!p) return;
    if (p.type === "free") { openFreePicker(); return; }
    if (p.type === "big") { openBigPicker(); return; }
    if (p.type === "services") { openServices(); return; }
    if (p.type === "row") { if (!openRow(p.id)) setHash(viewHash()); return; }
    const ok = p.type === "team" ? teamByKey.has(p.id) && (openTeam(p.id), true) : openGame(p.id);
    if (!ok) { openVia = ""; setHash(viewHash()); toast(p.type === "game" ? "That game is no longer listed" : "Team not found"); }
  }

  // ---------- events ----------
  let searchTimer;
  function setRegion(r) {
    if (r === state.region || !REGIONS[r]) return;
    state.region = r;
    if (state.price === "mine" && !hasServices()) state.price = "all"; // services are picked per country
    try { localStorage.setItem("fc-region", r); } catch { /* storage unavailable */ }
    const url = new URL(location.href);
    if (url.searchParams.has("region")) { url.searchParams.set("region", r); history.replaceState(null, "", url.pathname + url.search + url.hash); }
    render();
    fx("swapIn", $("#view-" + state.view));
    if (!$("#modal").hidden) route(); // redraw an open game or team with the new region's channels
    toast(`Showing where to watch in ${REGIONS[r].name}`);
  }

  function setQuery(q) {
    if (!state.q && q.trim()) window.scrollTo({ top: 0 });
    state.q = q.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const url = new URL(location.href);
      if (state.q) url.searchParams.set("q", state.q); else url.searchParams.delete("q");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      render();
    }, 140);
  }

  document.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-theme-toggle]")) return void setTheme(isLight() ? "dark" : "light");
    if (ev.target.closest("[data-chips-more]")) { chipsOpen = !chipsOpen; renderChips(); if (chipsOpen) $("#chipPanel .chip")?.focus(); return; }
    if (ev.target.closest("[data-chips-close]")) return void closeChips();
    { const sa = ev.target.closest("[data-sd-scroll]"); if (sa) { const s = sa.parentElement.querySelector(".sched-days"); s.scrollBy({ left: Number(sa.dataset.sdScroll) * s.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return; } }
    { const px = ev.target.closest("[data-promo-x]"); if (px) { try { localStorage.setItem("fc-promo-x", JSON.stringify([...new Set([...promosClosed(), px.dataset.promoX])])); } catch { /* storage unavailable */ } px.parentElement.remove(); return; } }
    { const th = ev.target.closest("[data-nm-theme]"); if (th) { setTheme(th.dataset.nmTheme); $(`[data-nm-theme="${th.dataset.nmTheme}"]`)?.focus(); return; } }
    { const pr = ev.target.closest("[data-past-retry]"); if (pr) { pastDays.delete(Number(pr.dataset.pastRetry)); refreshSchedule(); return; } }
    { const sm = ev.target.closest("[data-ss-month]"); if (sm) {
      if (season.team) { const h = document.getElementById(`ss-${sm.dataset.ssMonth}`); if (h) h.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return; }
      season.month = sm.dataset.ssMonth; render(); if (sm.hasAttribute("data-ss-scroll")) scrollToSeason(); return; } }
    { const pt = ev.target.closest("[data-pe-toggle]"); if (pt) { peOpen = !peOpen; try { sessionStorage.setItem("peOpen", peOpen ? "1" : "0"); } catch {} const card = pt.closest(".pe"); card.classList.toggle("is-open", peOpen); pt.setAttribute("aria-expanded", String(peOpen)); pt.textContent = peOpen ? "Hide games" : `See all ${playersEraGames().length} games`; return; } }
    if (chipsOpen && !ev.target.closest("#chipPanel")) closeChips(); // tap outside closes it
    if (chipsOpen && ev.target.closest("#chipPanel [data-league]")) chipsOpen = false; // picking a league closes it
    { const ct = ev.target.closest("[data-conf-toggle]"); if (ct) { const on = ct.getAttribute("aria-expanded") !== "true"; ct.setAttribute("aria-expanded", String(on)); if (on) $("#schedConf")?.focus(); return; } }
    if (ev.target.closest("[data-w27-videos]")) return void openW27Videos();
    { const pv = ev.target.closest("[data-w27-play]"); if (pv) return void playW27Video(pv.dataset.w27Play); }
    if (ev.target.closest("[data-w27-close]")) { wnba27BannerHTML.closed = true; ev.target.closest(".w27")?.remove(); return; }
    const t = ev.target.closest("[data-game],[data-team],[data-league],[data-price],[data-platform],[data-close],[data-scroll],[data-fav],[data-follow],[data-share],[data-retry],[data-anchor],[data-open-free],[data-free-conf],[data-quick],[data-bn],[data-open-row],[data-free-league],[data-region],[data-open-big],[data-open-services],[data-ics],[data-ics-team],[data-svc-clear],[data-sched-day],[data-sched-all],[data-sched-pick],[data-sched-remove],[data-sched-clear],[data-sched-conf-clear]");
    if (!t) return;
    if (t.dataset.openServices !== undefined) { ev.preventDefault(); return void openServices(); }
    if (t.dataset.schedDay) {
      const prev = schedDay;
      schedDay = t.dataset.schedDay === TEAM_TAB ? TEAM_TAB : Number(t.dataset.schedDay); schedAll = false;
      refreshSchedule(`[data-sched-day="${schedDay}"]`);
      if (prev !== schedDay) {
        // The team tab sits first, so it counts as "to the left" of every day.
        const pos = (v) => (v === TEAM_TAB ? -Infinity : v);
        fx("slideRows", $$("#schedule .srow"), pos(schedDay) > pos(prev) ? 1 : -1);
        fx("pop", $(`[data-sched-day="${schedDay}"]`), 1.05);
      }
      return;
    }
    if (t.dataset.schedPick) return void pickTeam(t.dataset.schedPick);
    if (t.dataset.schedConfClear !== undefined) return void setConf("");
    if (t.dataset.schedRemove) {
      schedTeams = schedTeams.filter((k) => k !== t.dataset.schedRemove);
      refreshSchedule();
      $("#schedFind")?.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.schedClear !== undefined) {
      schedTeams = []; if (schedDay === TEAM_TAB) schedDay = null;
      refreshSchedule();
      $("#schedFind")?.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.schedAll !== undefined) {
      const before = $$("#schedule .srow").length;
      schedAll = true; refreshSchedule();
      fx("show", $$("#schedule .srow").slice(before), { y: 8, step: 0.03 });
      return;
    }
    if (t.dataset.svcClear !== undefined) {
      $$('#svcForm input[name="svc"]').forEach((i) => { i.checked = false; });
      $("[data-svc-count]").textContent = svcButtonLabel(countWatchable(new Set()));
      return;
    }
    if (t.dataset.ics) {
      const g = gameById.get(t.dataset.ics);
      if (g) { downloadICS([g], SITE, `${matchupLabel(g)} ${ymd(g.date)}`); toast("Calendar file downloaded"); }
      return;
    }
    if (t.dataset.icsTeam) {
      const team = teamByKey.get(t.dataset.icsTeam);
      const key = t.dataset.icsTeam;
      const save = () => {
        const games = (scheduleCache.get(key) || []).filter((g) => g.state !== "post" && canCalendar(g)).sort((a, b) => a.date - b.date);
        if (team && games.length) { downloadICS(games, `${team.name} · ${SITE}`, `${team.name} schedule`); toast(`${plural(games.length, "game")} saved to a calendar file`); }
        else toast("No upcoming games to add yet");
      };
      if (scheduleCache.has(key) || !team) return void save();
      getJSON(`${ESPN}/${LEAGUES[team.league].espn}/teams/${team.espnId}/schedule`)
        .then((j) => scheduleCache.set(key, (j.events || []).map((e) => parseEspnEvent(e, team.league)).filter(Boolean)))
        .catch(() => scheduleCache.set(key, []))
        .finally(save);
      return;
    }
    if (t.dataset.price === "mine") {
      if (!hasServices()) return void openServices();
      state.price = "mine"; render(); return void openServices();
    }
    if (t.dataset.close !== undefined) return closeModal();
    if (t.dataset.share !== undefined) return shareCurrent();
    if (t.dataset.retry !== undefined) { t.disabled = true; return refreshLive(true); }
    if (t.dataset.anchor !== undefined) {
      ev.preventDefault();
      const target = document.getElementById(t.getAttribute("href").slice(1));
      if (target?.hidden && isNM()) { location.hash = "#platforms"; setTimeout(() => target.scrollIntoView({ block: "start" }), 120); return; }
      if (target) { target.scrollIntoView({ behavior: isNM() || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }
      return;
    }
    if (t.dataset.region) return void setRegion(t.dataset.region);
    if (t.dataset.quick !== undefined) { const v = t.dataset.quick; return void setQuick(quick === v ? "" : v); }
    if (t.dataset.bn) return void bottomNav(t.dataset.bn);
    if (t.dataset.freeConf !== undefined) { ev.preventDefault(); freeConf = t.dataset.freeConf; freeLeague = "all"; return void openFreePicker(); }
    if (t.dataset.openFree !== undefined) { ev.preventDefault(); return void openFreePicker(); }
    if (t.dataset.openBig !== undefined) { ev.preventDefault(); return void openBigPicker(); }
    if (t.dataset.openRow) { ev.preventDefault(); return void openRow(t.dataset.openRow); }
    if (t.dataset.freeLeague) { freeLeague = t.dataset.freeLeague; return void openFreePicker({ keepScroll: true }); }
    if (t.dataset.game) { ev.preventDefault(); return void openGame(t.dataset.game, { back: t.closest("#modal") ? modalKind : null }); }
    if (t.dataset.team) { ev.preventDefault(); return void openTeam(t.dataset.team); }
    if (t.dataset.league || t.dataset.price) {
      if (t.dataset.league) { state.league = t.dataset.league; stripScroll = null; if (location.hash.startsWith("#season")) history.replaceState(history.state, "", location.pathname + location.search); }
      if (t.dataset.price) state.price = t.dataset.price;
      if (t.tagName === "A") { // footer links: go to the games view, then scroll up
        ev.preventDefault();
        state.q = ""; $("#search").value = "";
        if (state.view !== "home") { state.view = "home"; setHash(""); }
        render(); window.scrollTo({ top: 0 });
        return;
      }
      render();
      fx("swapIn", $("#view-" + state.view));
      return;
    }
    if (t.dataset.platform) {
      closeModal();
      $("#search").value = t.dataset.platform;
      state.q = t.dataset.platform;
      if (state.view !== "home") { keepQueryOnRoute = true; location.hash = "#home"; }
      else { render(); window.scrollTo({ top: 0 }); }
      return;
    }
    if (t.dataset.follow) {
      const mt = $("#mtFind"); if (mt) mt.value = "";
      const key = t.dataset.follow;
      state.favs.add(key); saveFavs();
      toast(`Following ${teamByKey.get(key)?.short || "team"}`);
      render();
      fx("show", $$(".myteams .mt-card, .myteams .mt-add"), { y: 8, step: 0.04 });
      pendingBeam.add(key); flushBeam();
      return;
    }
    if (t.dataset.fav) {
      const k = t.dataset.fav;
      state.favs.has(k) ? state.favs.delete(k) : state.favs.add(k);
      state.favs.has(k) ? pendingBeam.add(k) : pendingBeam.delete(k);
      saveFavs();
      t.outerHTML = favButton(k, t.dataset.favName || "", t.dataset.favCompact !== undefined);
      fx("pop", $(`[data-fav="${CSS.escape(k)}"] svg`), 1.4);
      $(`[data-fav="${CSS.escape(k)}"]`)?.focus();
      toast(state.favs.has(k) ? `Following ${teamByKey.get(k)?.short || "team"}` : `Unfollowed ${teamByKey.get(k)?.short || "team"}`);
      render();
      return;
    }
    if (t.dataset.scroll) {
      const shelf = t.parentElement.querySelector(".shelf");
      // A full set of cards per click (the row shows exactly 4 on desktop); phones keep the partial step.
      const page = innerWidth > 760 ? shelf.clientWidth + 14 : shelf.clientWidth * 0.85;
      shelf.scrollBy({ left: Number(t.dataset.scroll) * page, behavior: "smooth" });
    }
  });

  // Phones: the search button opens the search box across the header row (CSS hides it otherwise).
  function openSearch() {
    $("#topbar").classList.remove("nm-away");
    $("#topbar").classList.add("searching");
    $("[data-search-open]").setAttribute("aria-expanded", "true");
    $("#search").focus();
  }
  function closeSearch({ focusButton = true } = {}) {
    $("#topbar").classList.remove("searching");
    $("[data-search-open]").setAttribute("aria-expanded", "false");
    if ($("#search").value) { $("#search").value = ""; setQuery(""); }
    if (focusButton) $("[data-search-open]").focus({ preventScroll: true });
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-search-open]")) openSearch();
    else if (e.target.closest("[data-search-close]")) closeSearch();
  });
  // Leaving an empty search box (tapping elsewhere, or focus moving on) folds it back into the button.
  document.addEventListener("pointerdown", (e) => {
    if ($("#topbar").classList.contains("searching") && !$("#search").value && !e.target.closest("#topbar")) closeSearch({ focusButton: false });
  }, { passive: true });
  $("#search").addEventListener("blur", () => setTimeout(() => {
    if (!$("#search").value && !$(".search").contains(document.activeElement)) closeSearch({ focusButton: false });
  }, 150));

  // Top search: as you type it suggests teams; picking one jumps into the Schedule with that team's
  // games (today's answer first). "Search everything" (or Enter with no team) shows the results page.
  let headIndex = -1;
  const SEARCH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  function renderHeadSuggest() {
    const box = $("#headSuggest"), input = $("#search"), q = input.value.trim();
    const list = teamSuggestions(q);
    const all = list.length; // index of the "search everything" option
    if (headIndex > all) headIndex = all;
    box.innerHTML = q ? list.map(({ t: team, n }, i) => `<li role="option" id="hs-${i}" class="sug" data-head-pick="${esc(team.key)}" aria-selected="${i === headIndex}">
        ${logoHTML(team)}${sugNameHTML(team)}
        <span class="sug-n">${n ? plural(n, "game") : "No games"}</span></li>`).join("")
      + `<li role="option" id="hs-${all}" class="sug sug-all" data-head-search aria-selected="${headIndex === all}">${SEARCH_ICON}<span class="sug-name">Search everything for “${esc(q)}”</span><span class="sug-n">Games &amp; services</span></li>` : "";
    box.hidden = !q;
    input.setAttribute("aria-expanded", String(!!q));
    if (q && headIndex >= 0) input.setAttribute("aria-activedescendant", `hs-${headIndex}`); else input.removeAttribute("aria-activedescendant");
  }
  function closeHeadSuggest() {
    headIndex = -1;
    $("#headSuggest").hidden = true;
    $("#search").setAttribute("aria-expanded", "false");
    $("#search").removeAttribute("aria-activedescendant");
  }
  function runSearch() {
    closeHeadSuggest();
    setQuery($("#search").value);
    $("#main").focus({ preventScroll: true });
  }
  function goToTeam(key) {
    closeHeadSuggest();
    $("#search").value = "";
    $("#search").blur();
    $("#topbar").classList.remove("searching");
    $("[data-search-open]").setAttribute("aria-expanded", "false");
    if (state.q) {
      state.q = "";
      const url = new URL(location.href); url.searchParams.delete("q");
      history.replaceState(null, "", url.pathname + url.search);
      render();
    }
    // Open the team's schedule card; Follow lives there.
    openTeam(key);
  }
  document.addEventListener("click", (e) => {
    const pick = e.target.closest("[data-head-pick]");
    if (pick) return void goToTeam(pick.dataset.headPick);
    if (e.target.closest("[data-head-search]")) runSearch();
  });
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest?.(".search")) closeHeadSuggest(); }, { passive: true });

  $("#search").addEventListener("input", (e) => {
    headIndex = e.target.value.trim() ? 0 : -1;
    renderHeadSuggest();
    if (!e.target.value.trim() && state.q) setQuery(""); // clearing the box goes back to the home page
  });
  $("#search").addEventListener("keydown", (e) => {
    const n = $$("#headSuggest .sug").length;
    const open = !$("#headSuggest").hidden && n;
    if (open && e.key === "ArrowDown") { e.preventDefault(); headIndex = (headIndex + 1) % n; renderHeadSuggest(); return; }
    if (open && e.key === "ArrowUp") { e.preventDefault(); headIndex = (headIndex - 1 + n) % n; renderHeadSuggest(); return; }
    if (e.key === "Enter") {
      e.preventDefault();
      const opt = open ? $$("#headSuggest .sug")[Math.max(0, headIndex)] : null;
      if (opt?.dataset.headPick) goToTeam(opt.dataset.headPick); else if (e.target.value.trim()) runSearch();
      return;
    }
    if (e.key === "Escape" && open) { e.preventDefault(); closeHeadSuggest(); return; }
    if (e.key === "Escape" && e.target.value) { e.preventDefault(); e.target.value = ""; setQuery(""); }
    else if (e.key === "Escape" && $("#topbar").classList.contains("searching")) { e.preventDefault(); closeSearch(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#modal").hidden) return closeModal();
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
    if (e.key === "/" && !typing && $("#modal").hidden) { e.preventDefault(); $("#search").focus(); }
  });
  window.addEventListener("hashchange", route);
  // Season schedule day headings pin just under the top bar (which tucks away on phones when scrolling down).
  { const mast = $(".masthead");
    if (mast) {
      const setStick = () => document.documentElement.style.setProperty("--ss-stick", `${mast.classList.contains("tucked") ? 0 : mast.offsetHeight}px`);
      setStick();
      if (window.ResizeObserver) new ResizeObserver(setStick).observe(mast);
      new MutationObserver(setStick).observe(mast, { attributes: true, attributeFilter: ["class"] });
    } }
  document.addEventListener("change", (e) => {
    if (!e.target.matches("[data-ss-team]")) return;
    season.team = e.target.value; season.month = "";
    render(); seasonHash(); scrollToSeason();
  });

  // Phones: price and region live behind one "Filters" button so the header is a row shorter.
  $("#filterToggle")?.addEventListener("click", () => {
    const f = $("#filters"), open = !f.classList.contains("open");
    f.classList.toggle("open", open);
    $("#filterToggle").setAttribute("aria-expanded", String(open));
    if (open) { fx("thumb", $("#priceSeg"), { animate: false }); fx("thumb", $("#regionSeg"), { animate: false }); }
  });
  // Computers: there's room, so the filters start open (phones keep them folded).
  if (innerWidth > 760 && $("#filterToggle")) {
    $("#filters").classList.add("open");
    $("#filterToggle").setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => { fx("thumb", $("#priceSeg"), { animate: false }); fx("thumb", $("#regionSeg"), { animate: false }); });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-more-watch]");
    if (!b) return;
    const box = b.closest(".more-watch"), open = !box.classList.contains("open");
    box.classList.toggle("open", open);
    b.setAttribute("aria-expanded", String(open));
    b.firstChild.textContent = open ? "Show less " : "More to watch ";
    if (open) fx("show", $$(".more-watch-body .shelf-block", box), { y: 8, step: 0.05 });
  });

  // The header stays on screen while scrolling (it used to slide away on phones).

  // ---------- light / dark ----------
  function syncThemeButton() {
    const b = $("[data-theme-toggle]"); if (!b) return;
    const next = isLight() ? "dark" : "light";
    b.setAttribute("aria-label", `Switch to ${next} mode`); b.title = `Switch to ${next} mode`;
    $('meta[name="theme-color"]')?.setAttribute("content", isLight() ? "#f6f5f2" : "#0a0a0c");
  }
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch {}
    syncThemeButton();
    render(); // logos switch between ESPN's light- and dark-background versions
  }
  syncThemeButton();

  // ---------- boot ----------
  $("#year").textContent = new Date().getFullYear();
  const initialQ = new URLSearchParams(location.search).get("q") || "";
  $("#search").value = initialQ; // also overrides any value the browser restored
  if (initialQ) $("#topbar").classList.add("searching"); // a ?q= link shows its search on phones too
  state.q = initialQ.trim();
  {
    const h = decodeURIComponent((location.hash || "").slice(1)).split("/")[0];
    if (["teams", "platforms"].includes(h)) state.view = h;
  }
  state.teams = loadTeams();
  route();

  let lastRefresh = 0;
  async function refreshLive(initial = false) {
    lastRefresh = Date.now(); staleAt = 0;
    const [{ games, failed }, news] = await Promise.all([loadScoreboards(), initial || !state.news.length ? loadNews() : Promise.resolve(state.news)]);
    syncOffline();
    if (failed && state.games.some((g) => !g.tba)) return; // keep last good data on a failed refresh
    state.liveFailed = failed;
    state.games = [...games, ...curatedGames()];
    state.news = news;
    const wasLoading = state.loading;
    state.loading = false;
    if ($("#modal").hidden || wasLoading) render(); else { renderTicker(); renderStats(); if (modalKind === "free") openFreePicker({ keepScroll: true }); if (modalKind === "row") openRow(openRowKey, { keepScroll: true }); if (modalKind === "big") openBigPicker({ keepScroll: true }); }
    if (wasLoading) processPendingOpen();
  }
  refreshLive(true).then(() => checkWnba27()).then((found) => { if (found) refreshLive(); });

  setInterval(() => { if (!document.hidden && !state.loading) refreshLive(); }, 120000);
  setInterval(async () => {
    if (document.hidden || state.loading) return;
    const news = await loadNews();
    if (news.length) { state.news = news; renderTicker(); }
  }, 15 * 60000);

  // ---------- installed app: offline helper, reconnecting, "Add to home screen" ----------
  addEventListener("offline", syncOffline);
  addEventListener("online", () => { syncOffline(); if (!state.loading) refreshLive(); });
  // Phones pause the page in the background, so get fresh scores when someone comes back to it.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !state.loading && Date.now() - lastRefresh > 60000) refreshLive(); });
  if ("serviceWorker" in navigator) {
    const start = () => {
      const first = !navigator.serviceWorker.controller;
      navigator.serviceWorker.register("/sw.js").catch(() => {});
      // First visit: load the games once more through the helper so they're saved for offline.
      if (first) navigator.serviceWorker.addEventListener("controllerchange", () => { if (!state.loading) refreshLive(); }, { once: true });
    };
    if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
  }
  let installEvent = null;
  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) document.documentElement.classList.add("is-app");
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; });
  addEventListener("appinstalled", () => { installEvent = null; document.documentElement.classList.add("is-app"); toast("The Tip-Off is installed"); });
  function openInstall() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const mac = !ios && /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
    // Safari's layout is the owner's choice and a site can't read it, so show every place Share can be.
    const key = (d) => `<i class="ik" aria-hidden="true"><svg viewBox="0 0 24 24">${d}</svg></i>`;
    const kShare = key('<path d="M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3"/>');
    const kMenu = key('<rect class="f" x="4" y="4" width="9" height="7" rx="1.5"/><path d="M4 15h16M4 20h11"/>');
    const kDots = key('<circle class="f" cx="5" cy="12" r="2"/><circle class="f" cx="12" cy="12" r="2"/><circle class="f" cx="19" cy="12" r="2"/>');
    const steps = ios ? [`<b>Open Share.</b> Use the button you see:
          <span class="ik-row">${kShare}<span><b>Share</b>: tap it.</span></span>
          <span class="ik-row">${kMenu}<span><b>Lines, by the web address</b>: tap it, then tap <b>Share</b>.</span></span>
          <span class="ik-row">${kDots}<span><b>Three dots</b>: tap it, then tap <b>Share</b>.</span></span>`,
        "Tap <b>Add to Home Screen</b>. You may need to scroll down to find it.", "Tap <b>Add</b>."]
      : mac ? ["Click the Share button in Safari's toolbar.", "Click <b>Add to Dock</b>.", "Click <b>Add</b>."]
      : /Android/.test(ua) ? ["Open your browser's menu.", "Tap <b>Add to Home screen</b> or <b>Install app</b>.", "Tap <b>Install</b> or <b>Add</b>."]
      : ["Open this site in Chrome or Edge.", "Open the browser's menu and find <b>Install The Tip-Off</b>. In Chrome it's under <b>Cast, save, and share</b>. In Edge it's under <b>Apps</b>.", "Click <b>Install</b>."];
    openModal(`<div class="qr-wrap install-wrap">
        <img class="install-icon" src="/assets/brand/app-icon-192.png?v=1" width="88" height="88" alt="" />
        <h2 id="modalTitle" class="qr-title">Add <span style="white-space:nowrap">The Tip-Off</span> to your ${ios || /Android/.test(ua) ? "home screen" : "computer"}</h2>
        <p class="qr-sub">It opens full screen like an app. It's free, with nothing to download from a store.</p>
        <ol class="install-steps">${steps.map((s) => `<li><span>${s}</span></li>`).join("")}</ol>
      </div>`, "Add The Tip-Off");
  }
  document.addEventListener("click", async (e) => {
    if (!e.target.closest?.("[data-install]")) return;
    e.preventDefault();
    if (!installEvent) return openInstall();
    const ev = installEvent; installEvent = null; // the browser allows one use
    try { await ev.prompt(); } catch { openInstall(); }
  });
})();
