const byId = (id) => document.getElementById(id);

const STAT_IDS = {
  Glory: 'stat-glory',
  Discipline: 'stat-discipline',
  Purse: 'stat-purse',
  Favour: 'stat-favour',
  Command: 'stat-command',
};

/** Mount the persistent hub and story reader controls. */
export function mount(app) {
  const hubEl = byId('hub');
  const gameEl = byId('game');
  const choicesEl = byId('choices');
  const reader = byId('reader');
  const start = byId('start');
  let lastFocusKey = '';

  function showReaderFocus(key) {
    if (key === lastFocusKey) return;
    lastFocusKey = key;
    requestAnimationFrame(() => reader.focus({ preventScroll: true }));
  }

  function hub(s) {
    document.body.classList.remove('playing');
    hubEl.hidden = false;
    gameEl.hidden = true;
    const saved = Boolean(s);
    start.textContent = saved ? 'Continue the story' : 'Begin the story';
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = saved ? '→' : '↗';
    start.append(arrow);
    byId('new').hidden = !saved;
    byId('resume-note').hidden = !saved;
    byId('loading').hidden = true;
  }

  function render(s) {
    document.body.classList.add('playing');
    hubEl.hidden = true;
    gameEl.hidden = false;
    const ending = s.phase === 'end';
    const stage = document.querySelector('.scene-column');
    stage?.classList.toggle('is-ending', ending);
    const chapterNo = String(s.i + 1).padStart(2, '0');
    const title = byId('chapter');
    const prose = byId('prose');
    const data = app.view(s);
    title.hidden = prose.hidden = ending;
    title.textContent = ending ? "" : data.title;
    prose.textContent = ending ? '' : data.prose;
    byId('chapter-number').textContent = ending ? 'CAMPAIGN COMPLETE' : `CHAPTER ${chapterNo}`;
    byId('chapter-place').textContent = ending ? 'THE ISTER FRONTIER' : app.shot(s.i)?.place?.toUpperCase() || 'THE ISTER FRONTIER';
    byId('scene-place').textContent = ending ? 'THE LAST STANDARD' : app.shot(s.i)?.place?.toUpperCase() || 'THE ISTER FRONTIER';
    byId('rank').textContent = data.rank;
    for (const [name, id] of Object.entries(STAT_IDS)) byId(id).textContent = String(s.stats[name]);

    choicesEl.replaceChildren();
    choicesEl.hidden = s.phase !== 'read';
    byId('outcome-panel').hidden = s.phase !== 'outcome';
    byId('ending').hidden = !ending;
    if (s.phase === 'read') {
      data.choices.forEach((choice, k) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'choice';
        button.dataset.k = String(k);
        button.disabled = choice.locked;
        button.setAttribute('aria-disabled', String(choice.locked));
        const number = document.createElement('span');
        number.className = 'choice-number';
        number.textContent = String(k + 1).padStart(2, '0');
        const copy = document.createElement('span');
        copy.className = 'choice-copy';
        const label = document.createElement('span');
        label.className = 'choice-label';
        label.textContent = choice.label;
        copy.append(label);
        if (choice.hint) {
          const hint = document.createElement('span');
          hint.className = 'choice-hint';
          hint.textContent = choice.hint;
          copy.append(hint);
        }
        if (choice.requirement) {
          const req = document.createElement('span');
          req.className = 'choice-lock';
          req.textContent = choice.locked ? `[LOCKED · ${choice.requirement}]` : `[${choice.requirement}]`;
          copy.append(req);
        }
        const arrow = document.createElement('span');
        arrow.className = 'choice-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = choice.locked ? '⊘' : '›';
        button.append(number, copy, arrow);
        button.addEventListener('click', () => app.onChoice(k));
        choicesEl.append(button);
      });
    }
    if (s.phase === 'outcome') {
      byId('outcome').textContent = data.outcome;
      byId('feedback').textContent = data.feedback || 'The campaign holds its course.';
    }
    if (ending) {
      byId('ending-title').textContent = data.ending.title;
      byId('ending-verdict').textContent = data.ending.text;
      byId('ending-rank').textContent = data.rank;
    }
    const focusKey = `${s.i}:${s.phase}:${s.pick ?? ''}`;
    showReaderFocus(focusKey);
  }

  start.addEventListener('click', app.onStart);
  byId('new').addEventListener('click', app.onNew);
  byId('home').addEventListener('click', app.onHome);
  byId('ending-home').addEventListener('click', app.onHome);
  byId('mute').addEventListener('click', app.onMute);
  byId('continue').addEventListener('click', app.onContinue);
  byId('restart').addEventListener('click', app.onRestart);
  return { render, hub };
}
