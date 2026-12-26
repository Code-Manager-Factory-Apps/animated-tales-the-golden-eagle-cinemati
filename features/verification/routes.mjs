#!/usr/bin/env node
/**
 * Deterministic campaign verifier. Run from the site root with:
 *   node --experimental-default-type=module features/verification/routes.mjs
 *
 * The story and simulation are imported directly; this file does not maintain
 * a second copy of campaign rules.
 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
const importLocal = (file) => import(pathToFileURL(resolve(root, file)).href);
const [{ STORY, N, SHOTS }, sim] = await Promise.all([
  importLocal('shared/constants.js'),
  importLocal('shared/state.js'),
]);
const { fresh, choose, advance, view, save, load } = sim;

const fail = (message) => { throw new Error(`[campaign verification] ${message}`); };
const hashSeed = (text) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};
function randomFor(seed) {
  let x = seed >>> 0;
  return () => {
    x += 0x6d2b79f5;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shotsByIndex = new Map(SHOTS.map((shot) => [shot.i, shot]));
const coverage = {
  chapterCount: N,
  shotCount: SHOTS.length,
  mappedChapters: 0,
  sceneRows: 0,
  uniqueShotIds: new Set(SHOTS.map((shot) => shot.id)).size,
};
console.log(`Available coverage: ${N} story chapters; ${SHOTS.length} shot records; ${coverage.uniqueShotIds} unique shot ids.`);
const editionMismatch = N !== 25;

for (let i = 0; i < N; i += 1) {
  const chapter = STORY.chapters[i];
  if (!chapter || typeof chapter.title !== 'string' || !chapter.title.trim()) fail(`missing scene/story chapter at index ${i}.`);
  if (typeof chapter.text !== 'function' && typeof chapter.dynamicText !== 'function') fail(`chapter ${i + 1} has no prose/narration source.`);
  if (!Array.isArray(chapter.choices) || chapter.choices.length < 2) fail(`chapter ${i + 1} has fewer than two choices.`);
  const shot = shotsByIndex.get(i);
  if (!shot || shot.i !== i || !shot.id || !shot.title || !shot.camera || !shot.place || !shot.action || !shot.weather || !shot.hour || !shot.sound) {
    fail(`missing or incomplete scene shot for chapter ${i + 1}.`);
  }
  coverage.mappedChapters += 1;
  coverage.sceneRows += 1;
}
console.log(`Scene coverage: ${coverage.mappedChapters}/${N} chapters mapped to complete, unique shots.`);

const styles = ['glory', 'discipline', 'command', 'favour', 'purse', 'chaos'];
function preference(choice, style, rng) {
  const d = choice.delta || {};
  const val = (key) => d[key] || 0;
  if (style === 'glory') return val('Glory') * 1.5 + val('Command') * 0.5 + val('Favour') * 0.25 + rng();
  if (style === 'discipline') return val('Discipline') * 1.5 + val('Command') + val('Glory') * 0.2 + rng();
  if (style === 'command') return val('Command') * 1.5 + val('Discipline') * 0.45 + val('Favour') * 0.2 + rng();
  if (style === 'favour') return val('Favour') * 1.25 + val('Command') * 0.4 + val('Glory') * 0.2 + rng();
  if (style === 'purse') return val('Purse') * 1.25 - val('Discipline') * 0.25 + rng();
  return rng() * 12 + Object.values(d).reduce((sum, n) => sum + n * (rng() - 0.45), 0);
}

function replay(indices, label) {
  let state = fresh();
  const steps = [];
  for (let i = 0; i < N; i += 1) {
    assert.equal(state.i, i, `${label}: replay did not visit chapter ${i + 1}`);
    assert.equal(state.phase, 'read', `${label}: chapter ${i + 1} did not enter read phase`);
    const reading = view(state);
    assert.ok(reading.title && typeof reading.prose === 'string' && reading.prose.trim(), `${label}: empty view prose at ${i + 1}`);
    assert.equal(reading.choices.length, STORY.chapters[i].choices.length, `${label}: choices omitted at ${i + 1}`);
    for (let choiceIndex = 0; choiceIndex < STORY.chapters[i].choices.length; choiceIndex += 1) {
      const source = STORY.chapters[i].choices[choiceIndex];
      const shown = reading.choices[choiceIndex];
      if (source.requires) {
        assert.ok(shown.requirement.includes(`${source.requires.stat} ≥ ${source.requires.min}`), `${label}: gate requirement hidden at chapter ${i + 1}, choice ${choiceIndex + 1}`);
        assert.equal(shown.locked, state.stats[source.requires.stat] < source.requires.min, `${label}: stat gate state mismatch at chapter ${i + 1}, choice ${choiceIndex + 1}`);
      }
      if (source.requiresFlag) {
        assert.ok(shown.requirement, `${label}: flag requirement hidden at chapter ${i + 1}, choice ${choiceIndex + 1}`);
        assert.equal(shown.locked, state.flags[source.requiresFlag] !== true, `${label}: flag gate state mismatch at chapter ${i + 1}, choice ${choiceIndex + 1}`);
      }
    }
    const k = indices[i];
    const sourceChoice = STORY.chapters[i].choices[k];
    assert.ok(sourceChoice, `${label}: invalid witness choice ${k} at chapter ${i + 1}`);
    assert.equal(reading.choices[k].locked, false, `${label}: witness selected locked choice at ${i + 1}`);
    const before = state;
    const after = choose(before, k);
    assert.notEqual(after, before, `${label}: legal choice became a dead end at ${i + 1}`);
    assert.equal(after.phase, 'outcome', `${label}: choice failed outcome phase at ${i + 1}`);
    assert.equal(after.pick, k, `${label}: selected pick was not persisted at ${i + 1}`);
    assert.equal(save(after), true, `${label}: outcome state could not be saved at ${i + 1}`);
    assert.deepEqual(load(), after, `${label}: outcome phase/pick/deltas did not survive save/load at ${i + 1}`);
    const outcome = view(after);
    assert.ok(outcome.outcome.trim(), `${label}: choice outcome missing at ${i + 1}`);
    const expectedChanges = {};
    for (const [name, raw] of Object.entries(sourceChoice.delta || {})) {
      const actual = after.stats[name] - before.stats[name];
      if (actual) expectedChanges[name] = actual;
    }
    assert.deepEqual(after.changes, expectedChanges, `${label}: actual stat deltas mismatch at ${i + 1}`);
    for (const flag of sourceChoice.flags || []) assert.equal(after.flags[flag], true, `${label}: flag ${flag} did not persist`);
    if (Object.keys(expectedChanges).length) assert.ok(outcome.feedback, `${label}: delta feedback missing at ${i + 1}`);
    assert.ok(typeof outcome.rank === 'string' && outcome.rank.trim(), `${label}: rank missing at ${i + 1}`);
    assert.equal(advance(after).i, i === N - 1 ? i : i + 1, `${label}: advance did not move/persist chapter`);
    state = advance(after);
    assert.equal(save(state), true, `${label}: read state could not be saved at ${i + 1}`);
    assert.deepEqual(load(), state, `${label}: chapter/read phase did not survive save/load at ${i + 1}`);
    steps.push({ chapter: i + 1, choice: sourceChoice.label });
  }
  assert.equal(state.phase, 'end', `${label}: campaign did not reach ending phase`);
  assert.ok(state.end >= 0 && state.end < STORY.endings.length, `${label}: invalid ending index`);
  const endingView = view(state);
  assert.equal(endingView.ending.id, STORY.endings[state.end].id, `${label}: ending view mismatch`);
  assert.ok(endingView.ending.text.trim(), `${label}: ending prose missing`);
  assert.ok(endingView.rank.trim(), `${label}: ending rank missing`);
  save(state);
  assert.deepEqual(load(), state, `${label}: save/load did not preserve end state and flags`);
  return { id: endingView.ending.id, title: endingView.ending.title, steps };
}

const witnesses = new Map();
const trials = Number.parseInt(process.env.ROUTE_TRIALS || '6000', 10);
if (!Number.isInteger(trials) || trials < 1) fail('ROUTE_TRIALS must be a positive integer.');
for (let run = 0; run < trials && witnesses.size < STORY.endings.length; run += 1) {
  const style = styles[run % styles.length];
  const rng = randomFor(hashSeed(`golden-eagle-campaign-v1:${run}:${style}`));
  let state = fresh();
  const path = [];
  let deadEnd = false;
  while (state.phase !== 'end') {
    const options = STORY.chapters[state.i].choices
      .map((choice, k) => ({ choice, k }))
      .filter(({ k }) => !view(state).choices[k].locked);
    if (options.length === 0) { deadEnd = true; break; }
    const picked = options.reduce((best, item) =>
      preference(item.choice, style, rng) > preference(best.choice, style, rng) ? item : best, options[0]);
    path.push(picked.k);
    const next = choose(state, picked.k);
    if (next === state) { deadEnd = true; break; }
    state = advance(next);
  }
  if (deadEnd) fail(`legal playthrough dead-ended during seeded strategy ${style}, trial ${run}.`);
  const id = STORY.endings[state.end].id;
  if (!witnesses.has(id)) witnesses.set(id, { path, foundAt: run, style });
}

const replayed = [];
for (const [id, witness] of witnesses) {
  const result = replay(witness.path, `ending ${id}`);
  replayed.push(result);
  console.log(`Witness (${witness.style}, seed ${witness.foundAt}) → ${result.title} [${id}]`);
  result.steps.forEach((step) => console.log(`  ${String(step.chapter).padStart(2, '0')}. ${step.choice}`));
}
if (witnesses.size < 4) fail(`only ${witnesses.size} distinct ending routes found in ${trials} seeded trials; at least four required.`);
console.log(`Verified ${replayed.length} reproducible distinct ending paths; ${N} chapters, stat deltas, flags, prose, ranks, phase transitions, and save/load persistence passed.`);
if (SHOTS.length !== N) fail(`shot coverage mismatch: N=${N}, SHOTS.length=${SHOTS.length}.`);
if (coverage.uniqueShotIds !== N) fail(`shot ids are not unique (${coverage.uniqueShotIds}/${N}).`);
if (editionMismatch) fail(`expected N=25 chapters; available coverage is ${N} chapters and ${SHOTS.length} shot records.`);
