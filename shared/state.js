import { N, SAVE, STORY } from './constants.js';

const VERSION = 1;
const statNames = STORY.stats;
let memorySave = null;

function clampStat(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { i, stats, flags, phase, pick, changes, end } = value;
  if (!Number.isInteger(i) || i < 0 || i >= N || !stats || typeof stats !== 'object' || Array.isArray(stats)) return null;
  if (!['read', 'outcome', 'end'].includes(phase)) return null;
  if (phase === 'end' && (!Number.isInteger(end) || end < 0 || end >= STORY.endings.length)) return null;
  if (phase !== 'end' && end !== null) return null;
  if (phase === 'outcome' && (!Number.isInteger(pick) || pick < 0 || pick >= STORY.chapters[i].choices.length)) return null;
  if (phase !== 'outcome' && pick !== null) return null;
  const cleanStats = {};
  for (const name of statNames) {
    if (!Number.isFinite(stats[name])) return null;
    cleanStats[name] = clampStat(stats[name]);
  }
  if (!flags || typeof flags !== 'object' || Array.isArray(flags)) return null;
  const cleanFlags = {};
  for (const [name, flag] of Object.entries(flags)) {
    if (typeof flag !== 'boolean') return null;
    if (flag) cleanFlags[name] = true;
  }
  const cleanChanges = {};
  if (changes && typeof changes === 'object' && !Array.isArray(changes)) {
    for (const name of statNames) {
      if (Number.isFinite(changes[name]) && changes[name] !== 0) cleanChanges[name] = Math.round(changes[name]);
    }
  }
  return { i, stats: cleanStats, flags: cleanFlags, phase, pick, changes: cleanChanges, end: phase === 'end' ? end : null };
}

function clone(s) {
  return { ...s, stats: { ...s.stats }, flags: { ...s.flags }, changes: { ...s.changes } };
}

export function fresh() {
  return {
    i: 0,
    stats: { ...STORY.initial },
    flags: {},
    phase: 'read',
    pick: null,
    changes: {},
    end: null,
  };
}

export function load() {
  let raw;
  try {
    raw = globalThis.localStorage?.getItem(SAVE);
  } catch {
    return memorySave ? clone(memorySave) : null;
  }
  if (raw === null || raw === undefined) return memorySave ? clone(memorySave) : null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.version !== VERSION) return null;
    return normalizeState(parsed.state);
  } catch {
    return null;
  }
}

export function save(s) {
  const clean = normalizeState(s);
  if (!clean) return false;
  memorySave = clone(clean);
  try {
    if (!globalThis.localStorage) return true;
    globalThis.localStorage.setItem(SAVE, JSON.stringify({ version: VERSION, state: clean }));
  } catch {
    // Keep the validated in-memory copy available when browser storage is blocked.
  }
  return true;
}

function isUnlocked(choice, s) {
  const req = choice.requires;
  if (req && (!statNames.includes(req.stat) || s.stats[req.stat] < req.min)) return false;
  if (choice.requiresFlag && s.flags[choice.requiresFlag] !== true) return false;
  return true;
}

export function choose(s, k) {
  if (!s || s.phase !== 'read' || !Number.isInteger(k)) return s;
  const chapter = STORY.chapters[s.i];
  const choice = chapter?.choices[k];
  if (!choice || !isUnlocked(choice, s)) return s;
  const next = clone(s);
  next.changes = {};
  for (const [name, rawDelta] of Object.entries(choice.delta || {})) {
    if (!statNames.includes(name) || !Number.isFinite(rawDelta)) continue;
    const before = next.stats[name];
    const after = clampStat(before + rawDelta);
    next.stats[name] = after;
    if (after !== before) next.changes[name] = after - before;
  }
  for (const flag of choice.flags || []) next.flags[flag] = true;
  next.phase = 'outcome';
  next.pick = k;
  return next;
}

export function advance(s) {
  if (!s || s.phase !== 'outcome') return s;
  if (s.i < N - 1) return { ...s, i: s.i + 1, phase: 'read', pick: null, changes: {}, end: null };
  const end = STORY.endings.findIndex((ending) => ending.when(s));
  return { ...s, phase: 'end', pick: null, changes: {}, end: end < 0 ? STORY.endings.length - 1 : end };
}

const labelRequirement = (choice) => {
  if (choice.requires) return `${choice.requires.stat} ≥ ${choice.requires.min}`;
  if (choice.requiresFlag) return choice.requiresFlagLabel || choice.requiresFlag.replaceAll('_', ' ');
  return '';
};

const feedbackText = (changes) => Object.entries(changes)
  .map(([name, amount]) => `${name} ${amount > 0 ? '+' : ''}${amount}`)
  .join(' · ');

export function view(s) {
  const chapter = STORY.chapters[s.i];
  const prose = chapter.dynamicText ? chapter.dynamicText(s) : chapter.text();
  const choices = chapter.choices.map((choice, k) => ({
    label: choice.label,
    hint: choice.hint || '',
    requirement: labelRequirement(choice),
    locked: !isUnlocked(choice, s),
  }));
  const selected = s.phase === 'outcome' ? chapter.choices[s.pick] : null;
  return {
    title: s.phase === 'end' ? STORY.endings[s.end].title : chapter.title,
    prose,
    rank: STORY.rankFor(s),
    choices,
    outcome: selected?.outcome || '',
    feedback: feedbackText(s.changes),
    ending: s.phase === 'end' ? STORY.endings[s.end] : null,
  };
}
