import type { Asset } from "./asset";

const stopWords = new Set("a an the and or for of to in with without me my you your please find show give get want need looking something some any free royalty asset assets texture textures image images background backgrounds like style type game games make making that this is are it really very can could would".split(" "));
const related: Record<string, string[]> = {
  "3d": ["model", "mesh"], model: ["3d", "mesh"], mesh: ["3d", "model"],
  furniture: ["chair", "table", "sofa", "cabinet"], chair: ["seat", "armchair", "stool"],
  vehicle: ["car", "truck", "bus", "train"], lowpoly: ["low", "poly", "kenney"],
  forest: ["tree", "leaves", "moss", "woodland"], jungle: ["tropical", "leaves", "palm", "forest"],
  nature: ["grass", "tree", "flower", "rock"], garden: ["flower", "plant", "grass"],
  grass: ["lawn", "meadow", "turf"], dirt: ["soil", "mud", "ground"], ground: ["terrain", "soil", "gravel"],
  desert: ["sand", "sandstone", "dune", "cactus"], beach: ["sand", "coast", "water"],
  ocean: ["water", "sea", "wave", "coral"], underwater: ["water", "fish", "coral"],
  water: ["wave", "ocean", "river"], mountain: ["rock", "cliff", "snow"],
  winter: ["snow", "ice", "frost"], snowy: ["snow", "ice"], frozen: ["ice", "snow", "frost"],
  fire: ["flame", "lava", "ember"], volcanic: ["lava", "basalt", "rock"],
  wood: ["wooden", "timber", "plank", "lumber"], wooden: ["wood", "timber", "plank"],
  stone: ["rock", "granite", "slate", "sandstone"], rock: ["stone", "cliff", "boulder"],
  metal: ["steel", "iron", "aluminum", "copper"], rusty: ["rust", "metal", "corrosion"],
  wall: ["brick", "plaster", "masonry"], floor: ["tile", "paving", "plank"],
  fabric: ["textile", "cloth", "cotton", "linen"], leather: ["hide", "suede"],
  pavement: ["asphalt", "paving", "concrete"], road: ["asphalt", "street", "pavement"],
  transparent: ["glass", "crystal", "window"], shiny: ["polished", "metal", "chrome", "glass"],
  rough: ["weathered", "stone", "grunge"], smooth: ["plaster", "polished", "marble"],
  old: ["worn", "weathered", "aged"], worn: ["weathered", "damaged", "grunge"],
  dirty: ["grunge", "stain", "mud"], broken: ["cracked", "damaged", "rubble"],
  cozy: ["wood", "fabric", "knit", "warm"], spooky: ["skull", "ghost", "dark", "grave"],
  scary: ["monster", "skull", "ghost"], horror: ["blood", "skull", "monster", "grunge"],
  cute: ["cat", "rabbit", "heart", "cartoon"], fantasy: ["magic", "dragon", "castle", "sword"],
  medieval: ["castle", "knight", "stone", "armor"], dungeon: ["stone", "brick", "gate", "skull"],
  space: ["star", "planet", "spaceship", "alien"], scifi: ["robot", "spaceship", "metal", "circuit"],
  futuristic: ["robot", "metal", "circuit", "neon"], cyberpunk: ["neon", "circuit", "metal"],
  steampunk: ["gear", "brass", "copper", "pipe"], industrial: ["metal", "concrete", "factory", "pipe"],
  dragon: ["scale", "reptile", "leather"], zombie: ["undead", "blood", "grunge"],
  pixel: ["sprite", "tile", "2d"], minecraft: ["voxel", "pixel", "block", "stone"],
  robot: ["android", "mechanical", "metal"], castle: ["fortress", "stone", "tower"],
  sword: ["blade", "katana", "saber"], gun: ["rifle", "pistol", "weapon"],
  warrior: ["knight", "fighter", "armor"], character: ["hero", "player", "person"],
  enemy: ["monster", "zombie", "orc"], monster: ["creature", "beast", "dragon"],
  animal: ["cat", "dog", "bird", "horse"], food: ["fruit", "bread", "meat", "apple"],
  plant: ["leaf", "flower", "tree"], treasure: ["gold", "coin", "chest", "gem"],
  ui: ["button", "arrow", "interface", "icon"], hud: ["heart", "health", "crosshair"],
  red: ["crimson", "scarlet"], green: ["leaf", "grass", "moss"], blue: ["water", "sky", "azure"],
  purple: ["violet", "lavender"], yellow: ["gold", "ochre"], pink: ["rose", "magenta"],
  dark: ["black", "charcoal"], bright: ["light", "white"], rainbow: ["colorful", "multicolor"],
  circle: ["round", "orb", "ring"], hexagon: ["hexagonal", "honeycomb"],
};

function words(value: string) { return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g) ?? []; }

export function createVocabulary(assets: Asset[]) {
  const frequency = new Map<string, number>();
  for (const asset of assets) for (const word of new Set(words(`${asset.title} ${asset.tags.join(" ")} ${asset.pack}`))) {
    if (word.length < 3 || word.length > 25 || stopWords.has(word) || /^\d+$/.test(word)) continue;
    frequency.set(word, (frequency.get(word) ?? 0) + 1);
  }
  const byPrefix = new Map<string, string[]>();
  for (const [word] of [...frequency].sort((a, b) => b[1] - a[1])) {
    const prefix = word.slice(0, 2);
    const entries = byPrefix.get(prefix) ?? [];
    if (entries.length < 240) entries.push(word);
    byPrefix.set(prefix, entries);
  }
  return { frequency, byPrefix };
}

// Adjacent transpositions count as one edit (e.g. 'wodo' -> 'wood').
function editDistance(a: string, b: string) {
  const rows = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) rows[i][0] = i;
  for (let j = 0; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
  }
  return rows[a.length][b.length];
}

export function resolveSearch(query: string, vocabulary: ReturnType<typeof createVocabulary>) {
  const emojis: Record<string, string> = { "🌲": " forest ", "🌳": " tree ", "🔥": " fire ", "💧": " water ", "⭐": " star ", "🪨": " stone ", "🧱": " brick ", "❤️": " heart ", "❄️": " snow " };
  let normalized = query.replace(/sci[ -]fi/gi, "scifi");
  for (const [emoji, word] of Object.entries(emojis)) normalized = normalized.replaceAll(emoji, word);
  const direct = [...new Set(words(normalized).filter((word) => !stopWords.has(word)))].slice(0, 8);
  const extra = new Set<string>();
  for (const word of direct) {
    for (const synonym of related[word] ?? related[word.replace(/s$/, "")] ?? []) extra.add(synonym);
    if (vocabulary.frequency.has(word) || word.length < 3 || word.length > 25) continue;
    const candidates = (vocabulary.byPrefix.get(word.slice(0, 2)) ?? []).filter((candidate) => Math.abs(candidate.length - word.length) <= 2);
    const closest = candidates.map((term) => ({ term, distance: editDistance(word, term) })).filter((entry) => entry.distance <= (word.length <= 4 ? 1 : 2)).sort((a, b) => a.distance - b.distance).slice(0, 2);
    for (const { term } of closest) { extra.add(term); for (const synonym of related[term] ?? []) extra.add(synonym); }
  }
  return { direct: direct.join(" "), expanded: [...new Set([...direct, ...extra])].slice(0, 40).join(" "), relatedTerms: [...extra].filter((term) => !direct.includes(term)).slice(0, 20) };
}
