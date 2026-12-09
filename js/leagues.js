/*
 * League catalog.
 * - WNBA and NCAA D1 schedules load live from ESPN's public scoreboard feed.
 * - UpShot, Unrivaled and FIBA/Olympic games aren't in that feed, so they are listed here by hand.
 *   Update `events` below as schedules are announced.
 */

const LEAGUES = {
  wnba: {
    id: "wnba", name: "WNBA", short: "WNBA", color: "#ff6a13",
    espn: "wnba",
    season: "Regular season runs May–September. Playoffs and Finals in the fall.",
    // Platforms that regularly carry games (national deal from 2026 + local/League Pass).
    platforms: ["abc", "espn", "espn2", "espnunl", "nbc", "peacock", "prime", "cbs", "ion", "leaguepass", "local"],
    // Canada: Bell Media (TSN, CTV, Crave) multi-year deal from 2026, plus Prime Video exclusives.
    platformsCA: ["tsn", "tsnplus", "ctv", "crave", "prime", "leaguepass"],
  },
  ncaa: {
    id: "ncaa", name: "Division I College", short: "NCAA D1", color: "#3b82f6",
    espn: "womens-college-basketball",
    season: "Season runs November–April. March Madness ends in early April.",
    platforms: ["espnplus", "espn", "espn2", "espnu", "abc", "secn", "secnplus", "accn", "accnx", "btn", "b1gplus", "fox", "fs1", "cbs", "cbssn", "nbc", "peacock", "flo", "youtube"],
    // Canada: TSN holds NCAA rights and carries ESPN's college games, mostly on TSN+.
    platformsCA: ["tsn", "tsnplus", "flo", "youtube"],
  },
  fiba: {
    id: "fiba", name: "Olympic / FIBA", short: "FIBA", color: "#22c55e",
    season: "International windows run year-round. The next Olympics is LA 2028.",
    platforms: ["courtside", "youtube", "espnplus", "nbc", "peacock"],
    // Canada: Bell Media has exclusive FIBA and Canada Basketball rights; CBC has the Olympics through 2032.
    platformsCA: ["tsn", "tsnplus", "cbc"],
  },
  upshot: {
    id: "upshot", name: "UpShot League", short: "UpShot", color: "#f43f5e",
    season: "Spring/summer pro league in the Southeast. Season 1 tipped off May 15, 2026.",
    platforms: ["youtube", "scripps", "local"],
    platformsCA: ["youtube"],
  },
  unrivaled: {
    id: "unrivaled", name: "Unrivaled", short: "Unrivaled", color: "#a855f7",
    season: "3-on-3 winter league. Season three tips off January 8, 2027, on a multi-city tour.",
    platforms: ["tnt", "trutv", "hbomax"],
    platformsCA: [], // no Canadian broadcaster announced for 2027
  },
};

/* Teams for leagues that don't come from ESPN. */
const CURATED_TEAMS = {
  // Logos from upshotleague.com, saved in assets/upshot/.
  upshot: [
    { name: "Baltimore Starlings", color: "dc2626", logo: "assets/upshot/baltimore-starlings.png" },
    { name: "Charlotte Crown", color: "6d28d9", logo: "assets/upshot/charlotte-crown.png" },
    { name: "Greensboro Groove", color: "0ea5e9", logo: "assets/upshot/greensboro-groove.png" },
    { name: "Jacksonville Waves", color: "14b8a6", logo: "assets/upshot/jacksonville-waves.png" },
    { name: "Nashville Vibe", color: "1e3a8a", logo: "assets/upshot/nashville-vibe.png" },
    { name: "Savannah Steel", color: "ec4899", logo: "assets/upshot/savannah-steel.png" },
  ],
  // Club badges from unrivaled.basketball/clubs, saved in assets/unrivaled/.
  unrivaled: [
    { name: "Breeze BC", color: "38bdf8", logo: "assets/unrivaled/breeze.png" },
    { name: "Hive BC", color: "facc15", logo: "assets/unrivaled/hive.png" },
    { name: "Laces BC", color: "f472b6", logo: "assets/unrivaled/laces.png" },
    { name: "Lunar Owls BC", color: "312e81", logo: "assets/unrivaled/lunar-owls.png" },
    { name: "Mist BC", color: "5eead4", logo: "assets/unrivaled/mist.png" },
    { name: "Phantom BC", color: "111827", logo: "assets/unrivaled/phantom.png" },
    { name: "Rose BC", color: "be123c", logo: "assets/unrivaled/rose.png" },
    { name: "Vinyl BC", color: "7c2d12", logo: "assets/unrivaled/vinyl.png" },
  ],
  // National team flags from ESPN (same image service as the WNBA and college logos).
  fiba: [
    { name: "USA", color: "1d4ed8", logo: "https://a.espncdn.com/i/teamlogos/countries/500/usa.png" },
    { name: "Australia", color: "15803d", logo: "https://a.espncdn.com/i/teamlogos/countries/500/aus.png" },
    { name: "France", color: "1e3a8a", logo: "https://a.espncdn.com/i/teamlogos/countries/500/fra.png" },
    { name: "Spain", color: "b91c1c", logo: "https://a.espncdn.com/i/teamlogos/countries/500/esp.png" },
    { name: "Canada", color: "dc2626", logo: "https://a.espncdn.com/i/teamlogos/countries/500/can.png" },
    { name: "Japan", color: "e11d48", logo: "https://a.espncdn.com/i/teamlogos/countries/500/jpn.png" },
    { name: "Belgium", color: "111827", logo: "https://a.espncdn.com/i/teamlogos/countries/500/bel.png" },
    { name: "China", color: "dc2626", logo: "https://a.espncdn.com/i/teamlogos/countries/500/chn.png" },
    { name: "Germany", color: "0f172a", logo: "https://a.espncdn.com/i/teamlogos/countries/500/ger.png" },
    { name: "Nigeria", color: "16a34a", logo: "https://a.espncdn.com/i/teamlogos/countries/500/ngr.png" },
  ],
};

/*
 * Unrivaled 2027 season, from unrivaled.basketball/schedule (Dec 2026).
 * [tip-off ISO, away club, home club, event, venue, city, flex?]. Clubs drop the "BC".
 * flex = 305 Day: Unrivaled sets which pair plays in which slot closer to the day.
 */
const UNRIVALED_GAMES = [
  ["2027-01-08T19:00:00-05:00", "Phantom", "Mist", "Boston is Unrivaled", "TD Garden", "Boston, MA"],
  ["2027-01-08T20:30:00-05:00", "Vinyl", "Breeze", "Boston is Unrivaled", "TD Garden", "Boston, MA"],
  ["2027-01-08T19:00:00-08:00", "Rose", "Lunar Owls", "Los Angeles is Unrivaled", "Intuit Dome", "Inglewood, CA"],
  ["2027-01-08T20:30:00-08:00", "Hive", "Laces", "Los Angeles is Unrivaled", "Intuit Dome", "Inglewood, CA"],
  ["2027-01-11T19:00:00-05:00", "Mist", "Breeze", "Detroit is Unrivaled", "Little Caesars Arena", "Detroit, MI"],
  ["2027-01-11T20:30:00-05:00", "Vinyl", "Phantom", "Detroit is Unrivaled", "Little Caesars Arena", "Detroit, MI"],
  ["2027-01-11T19:00:00-08:00", "Hive", "Rose", "San Francisco is Unrivaled", "Chase Center", "San Francisco, CA"],
  ["2027-01-11T20:30:00-08:00", "Laces", "Lunar Owls", "San Francisco is Unrivaled", "Chase Center", "San Francisco, CA"],
  ["2027-01-19T19:30:00-05:00", "Vinyl", "Mist", "Mist Banner Presentation", "Sephora Arena", "Miami, FL"],
  ["2027-01-19T21:00:00-05:00", "Lunar Owls", "Hive", "Mist Banner Presentation", "Sephora Arena", "Miami, FL"],
  ["2027-01-20T19:30:00-05:00", "Rose", "Laces", "Mist Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-01-20T21:00:00-05:00", "Breeze", "Phantom", "Mist Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-01-22T19:30:00-05:00", "Lunar Owls", "Breeze", "New York is Unrivaled", "Barclays Center", "Brooklyn, NY"],
  ["2027-01-22T21:00:00-05:00", "Hive", "Mist", "New York is Unrivaled", "Barclays Center", "Brooklyn, NY"],
  ["2027-01-23T20:00:00-05:00", "Laces", "Vinyl", "", "Sephora Arena", "Miami, FL"],
  ["2027-01-23T21:30:00-05:00", "Rose", "Phantom", "", "Sephora Arena", "Miami, FL"],
  ["2027-01-24T13:00:00-06:00", "Mist", "Lunar Owls", "Minny is Unrivaled", "Target Center", "Minneapolis, MN"],
  ["2027-01-24T14:30:00-06:00", "Breeze", "Hive", "Minny is Unrivaled", "Target Center", "Minneapolis, MN"],
  ["2027-01-26T19:30:00-05:00", "Phantom", "Laces", "", "Sephora Arena", "Miami, FL"],
  ["2027-01-26T21:00:00-05:00", "Rose", "Vinyl", "", "Sephora Arena", "Miami, FL"],
  ["2027-01-29T19:30:00-05:00", "Hive", "Vinyl", "", "Sephora Arena", "Miami, FL"],
  ["2027-01-29T21:00:00-05:00", "Lunar Owls", "Phantom", "", "Sephora Arena", "Miami, FL"],
  ["2027-01-30T20:00:00-05:00", "Laces", "Mist", "Hive Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-01-30T21:30:00-05:00", "Breeze", "Rose", "Hive Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-01-31T20:00:00-05:00", "Phantom", "Hive", "Rose Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-01-31T21:30:00-05:00", "Vinyl", "Lunar Owls", "Rose Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-01T19:30:00-05:00", "Laces", "Breeze", "Phantom Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-01T21:00:00-05:00", "Rose", "Mist", "Phantom Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-05T19:30:00-05:00", "Laces", "Hive", "", "Sephora Arena", "Miami, FL"],
  ["2027-02-05T21:00:00-05:00", "Breeze", "Lunar Owls", "", "Sephora Arena", "Miami, FL"],
  ["2027-02-06T20:00:00-05:00", "Mist", "Vinyl", "", "Sephora Arena", "Miami, FL"],
  ["2027-02-06T21:30:00-05:00", "Phantom", "Rose", "", "Sephora Arena", "Miami, FL"],
  ["2027-02-07T20:00:00-05:00", "Hive", "Breeze", "Vinyl Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-07T21:30:00-05:00", "Lunar Owls", "Laces", "Vinyl Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-08T19:30:00-05:00", "Mist", "Phantom", "Breeze Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-08T21:00:00-05:00", "Vinyl", "Rose", "Breeze Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-12T18:30:00-06:00", "Phantom", "Breeze", "Houston is Unrivaled", "Toyota Center", "Houston, TX"],
  ["2027-02-12T20:00:00-06:00", "Vinyl", "Laces", "Houston is Unrivaled", "Toyota Center", "Houston, TX"],
  ["2027-02-13T20:00:00-05:00", "Rose", "Hive", "", "Sephora Arena", "Miami, FL"],
  ["2027-02-13T21:30:00-05:00", "Lunar Owls", "Mist", "", "Sephora Arena", "Miami, FL"],
  ["2027-02-15T19:30:00-05:00", "Phantom", "Vinyl", "Philly is Unrivaled", "Xfinity Mobile Arena", "Philadelphia, PA"],
  ["2027-02-15T21:00:00-05:00", "Breeze", "Laces", "Philly is Unrivaled", "Xfinity Mobile Arena", "Philadelphia, PA"],
  ["2027-02-18T19:00:00-05:00", null, null, "1-on-1 Tournament", "Sephora Arena", "Miami, FL"],
  ["2027-02-19T19:30:00-05:00", null, null, "1-on-1 Tournament", "Sephora Arena", "Miami, FL"],
  ["2027-02-20T18:00:00-05:00", null, null, "1-on-1 Tournament", "Sephora Arena", "Miami, FL"],
  ["2027-02-23T20:00:00-05:00", "Lunar Owls", "Rose", "Ally Fan Appreciation Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-23T21:30:00-05:00", "Mist", "Hive", "Ally Fan Appreciation Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-26T19:30:00-05:00", "Phantom", "Lunar Owls", "Allyship Weekend", "Sephora Arena", "Miami, FL"],
  ["2027-02-26T21:00:00-05:00", "Vinyl", "Hive", "Allyship Weekend", "Sephora Arena", "Miami, FL"],
  ["2027-02-27T17:00:00-05:00", "Laces", "Rose", "Allyship Weekend", "Sephora Arena", "Miami, FL"],
  ["2027-02-27T18:30:00-05:00", "Breeze", "Mist", "Allyship Weekend", "Sephora Arena", "Miami, FL"],
  ["2027-02-28T20:00:00-05:00", "Lunar Owls", "Vinyl", "Laces Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-02-28T21:30:00-05:00", "Hive", "Phantom", "Laces Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-03-01T19:30:00-05:00", "Rose", "Breeze", "Lunar Owls Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-03-01T21:00:00-05:00", "Mist", "Laces", "Lunar Owls Club Night", "Sephora Arena", "Miami, FL"],
  ["2027-03-05T13:00:00-05:00", "Breeze", "Vinyl", "305 Day", "Sephora Arena", "Miami, FL", true],
  ["2027-03-05T14:30:00-05:00", "Hive", "Lunar Owls", "305 Day", "Sephora Arena", "Miami, FL", true],
  ["2027-03-05T19:30:00-05:00", "Laces", "Phantom", "305 Day", "Sephora Arena", "Miami, FL", true],
  ["2027-03-05T21:00:00-05:00", "Mist", "Rose", "305 Day", "Sephora Arena", "Miami, FL", true],
];

/*
 * Hand-entered events. `date` is ISO. `tba: true` means the exact matchups or time
 * aren't announced yet; platforms are the expected carriers based on the league's deal.
 */
const CURATED_EVENTS = [
  {
    id: "upshot-s2", league: "upshot", tba: true,
    date: "2027-05-14T19:00:00-04:00",
    title: "UpShot League Season 2",
    subtitle: "Opening date and schedule TBA",
    home: "UpShot League", away: null,
    platforms: ["youtube", "scripps", "local"],
    expected: true,
    link: "https://en.wikipedia.org/wiki/UpShot_League",
  },
  {
    id: "wnba-2027", league: "wnba", tba: true,
    date: "2027-05-14T19:00:00-04:00",
    title: "WNBA 2027 Season Tip-Off",
    subtitle: "Schedule TBA. Live games show here once it's out.",
    home: "WNBA", away: null,
    platforms: ["abc", "espn", "nbc", "peacock", "prime", "cbs", "ion", "leaguepass"],
    expected: true,
    link: "https://www.wnba.com/schedule",
  },
  {
    id: "la28", league: "fiba", tba: true,
    date: "2028-07-15T12:00:00-07:00",
    title: "LA 2028 Olympic Women's Basketball",
    subtitle: "Olympic tournament in Los Angeles",
    home: "USA", away: null,
    platforms: ["nbc", "peacock"],
    expected: true,
    link: "https://la28.org",
  },
  {
    id: "fiba-windows", league: "fiba", tba: true,
    date: "2027-02-01T12:00:00Z",
    title: "FIBA Women's International Windows",
    subtitle: "Qualifiers & continental cups · dates TBA",
    home: "FIBA", away: null,
    platforms: ["courtside", "youtube"],
    expected: true,
    link: "https://www.fiba.basketball",
  },
];
