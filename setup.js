// First run: a few questions, one screen each.
(function (A) {
  'use strict';
  const { S, state, h, field, input, moneyInput, segmented, toast } = A;

  // Theme swatches. Picking one shows it straight away.
  A.themePicker = (onPick) => {
    const box = h('div.themes', { role: 'group', 'aria-label': 'Theme' });
    for (const [id, name] of window.SpendLook.THEMES) {
      box.append(h('button.theme', { 'data-theme': id, 'data-id': id, 'aria-pressed': String(state.settings.theme === id), onclick(ev) {
        for (const b of box.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
        window.SpendLook.apply(id, state.settings.mode);
        onPick({ theme: id });
      } }, h('span.swatch', { 'aria-hidden': 'true' }, [40, 75, 30, 100, 55].map(n => h('i', { style: { height: `${n}%` } }))), name));
    }
    return box;
  };

  let dlg = null;
  A.setup = {
    get open() { return !!dlg; },
    close() { if (dlg) { dlg.close(); } },
    start(step = 0) {
      if (dlg) dlg.close();
      const draft = {};
      const box = h('form', { novalidate: true });
      const err = h('p.err', { role: 'alert' });
      const mine = h('dialog.setup', { id: 'setup', 'aria-label': 'Set up Spend', oncancel: (ev) => ev.preventDefault(), onclose() { mine.remove(); if (dlg === mine) dlg = null; } }, box);
      const done = () => { try { localStorage.setItem('spend_setup', '1'); } catch { /* storage off */ } mine.close(); };

      const STEPS = [
        () => ({
          title: 'Know what you can spend today.',
          body: [h('p', null, 'Spend reads your bank texts, sets aside your bills and savings, and gives you one number for the day.')],
          next: 'Get started',
          extra: S.cloudAvailable && !S.user && h('button.on-hero.ghost', { id: 'setup-sign-in', onclick: () => A.sheets.account() }, 'I have an account'),
        }),
        () => ({
          title: 'Make it yours.',
          body: [field('What should I call you?', input('name', { value: state.settings.name, maxlength: 30, autocomplete: 'given-name' })), A.themePicker((c) => Object.assign(draft, c))],
          read: (e) => { draft.name = e.namedItem('name').value.trim(); },
        }),
        () => ({
          title: 'What lands on payday?',
          body: [field('Monthly salary', moneyInput('salary', state.settings.salary)),
            h('div.pair', null, field('Payday', input('payday', { type: 'number', inputmode: 'numeric', min: 1, max: 28, value: String(state.settings.payday) })),
              field('Currency', input('currency', { maxlength: 3, autocapitalize: 'characters', value: state.settings.currency }))),
            field('Save each month', moneyInput('savings', state.settings.savings)),
            h('div.pair', null, field('Utilities & phone', moneyInput('bills', (state.settings.fixed || {}).bills)), field('Money home', moneyInput('family', (state.settings.fixed || {}).family)))],
          read(e) { const r = A.sheets.readIncome(e); if (typeof r === 'string') return r; Object.assign(draft, r); },
        }),
        () => ({
          title: 'How should I talk to you?',
          body: [segmented([['blunt', 'Blunt'], ['gentle', 'Gentle'], ['numbers', 'Numbers']], state.settings.tone, (tone) => { draft.tone = tone; }, 'Tone'),
            h('p', null, 'Next, add your loans, instalments and subscriptions under Plan, and paste the bank texts you have had since payday.')],
          next: 'Open Spend',
        }),
      ];
      function draw() {
        const s = STEPS[step]();
        err.textContent = '';
        box.replaceChildren(
          h('div.steps-bar', { role: 'img', 'aria-label': `Step ${step + 1} of ${STEPS.length}` }, STEPS.map((_, i) => h(`i${i <= step ? '.on' : ''}`))),
          h('h1', null, s.title), h('div.setup-body', null, s.body), err,
          h('footer', null, h('button.on-hero', { id: 'setup-next' }, s.next || 'Continue'), s.extra,
            step > 0 && h('button.on-hero.ghost', { onclick() { step--; draw(); } }, 'Back'), step === 0 && h('button.on-hero.ghost', { id: 'setup-skip', onclick: done }, 'Skip setup')));
        box.querySelector('#setup-next').type = 'submit';
        box.onsubmit = async (ev) => {
          ev.preventDefault();
          const problem = s.read && s.read(box.elements);
          if (problem) { err.textContent = problem; return; }
          try {
            if (step > 0) await A.save(draft);
            if (step === STEPS.length - 1) { done(); toast('All set'); return; }
            step++; draw();
          } catch (e) { err.textContent = e.message; }
        };
      }
      draw();
      dlg = mine;
      document.body.append(mine);
      mine.showModal();
    },
    // Only for someone new: nothing entered, and setup never finished or skipped.
    maybe() {
      let seen = false;
      try { seen = !!localStorage.getItem('spend_setup'); } catch { /* storage off */ }
      const s = state.settings;
      const fresh = !seen && !s.salary && !s.name && !state.rows.length;
      if (!fresh) { if (dlg && (s.salary || s.name || state.rows.length)) dlg.close(); return; }
      if (!dlg) A.setup.start(S.user ? 1 : 0);
      else if (S.user && dlg.querySelector('#setup-sign-in')) A.setup.start(1);
    },
  };
})(window.App);
