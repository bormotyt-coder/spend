// First run (and "Run setup again"): a few questions, one screen each.
(function (A) {
  'use strict';
  const { S, state, h, icon, field, input, moneyInput, segmented, toast } = A;

  // Theme swatches. Picking one shows it straight away.
  A.themePicker = (onPick) => {
    const box = h('div.themes', { role: 'group', 'aria-label': 'Theme' });
    for (const [id, name] of window.SpendLook.THEMES) {
      box.append(h('button.theme', { 'data-theme': id, 'data-id': id, 'data-art': window.SpendLook.MATCHING[id], 'aria-pressed': String(state.settings.theme === id), onclick(ev) {
        for (const b of box.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
        window.SpendLook.apply(id, state.settings.mode, state.settings.pattern);
        onPick({ theme: id });
      } }, h('span.swatch', { 'aria-hidden': 'true' }, [40, 75, 30, 100, 55].map(n => h('i', { style: { height: `${n}%` } }))), name));
    }
    return box;
  };

  let dlg = null;
  A.setup = {
    get open() { return !!dlg; },
    // manual: opened by you, so it can be closed.
    start(step = 0, manual = false) {
      if (dlg) dlg.close();
      const box = h('form', { novalidate: true });
      const err = h('p.err', { role: 'alert' });
      const mine = h('dialog.setup', { id: 'setup', 'aria-label': 'Set up Spend', oncancel: (ev) => { if (!manual) ev.preventDefault(); },
        onclose() { document.body.append(document.getElementById('toast')); mine.remove(); if (dlg === mine) dlg = null; } }, box);
      if (manual) mine.dataset.manual = '1';
      const done = () => { try { localStorage.setItem('spend_setup', '1'); } catch { /* storage off */ } document.body.append(document.getElementById('toast')); mine.close(); };

      // Each kind of instalment gets the same step. No dates: all are counted on statement day.
      const plans = (kind, title, about) => {
        const rows = A.sheets.planRows(kind);
        const day = A.L.ordinal(state.settings.cardDay || 21);
        return { title, body: [h('p', null, `${about} Enter what’s still to pay. Each is counted on the ${day}.`), rows.nodes], read: () => rows.read() };
      };

      const STEPS = [
        () => ({
          title: 'Know what you can spend today.', logo: true,
          body: [h('p', null, 'Spend reads your bank texts, sets aside your bills and savings, and gives you one number for the day.')],
          next: S.cloudAvailable && !S.user ? 'Set up without an account' : 'Get started',
          first: S.cloudAvailable && !S.user && [
            h('button.on-hero', { id: 'setup-sign-up', onclick: () => A.sheets.account(true) }, 'Create account'),
            h('button.on-hero.ghost', { id: 'setup-sign-in', onclick: () => A.sheets.account() }, 'I have an account')],
        }),
        () => {
          let theme = null;
          return {
            title: 'Make it yours.',
            body: [field('What should I call you?', input('name', { value: state.settings.name, maxlength: 30, autocomplete: 'given-name' })), A.themePicker((c) => { theme = c.theme; })],
            read: (e) => Object.assign({ name: e.namedItem('name').value.trim() }, theme && { theme }),
          };
        },
        () => ({
          title: 'What lands on payday?',
          body: [field('Monthly salary', moneyInput('salary', state.settings.salary)),
            h('div.pair', null, field('Payday', input('payday', { type: 'number', inputmode: 'numeric', min: 1, max: 28, value: String(state.settings.payday) })),
              field('Currency', input('currency', { maxlength: 3, autocapitalize: 'characters', value: state.settings.currency }))),
            field('Save each month', moneyInput('savings', state.settings.savings))],
          read: (e) => A.sheets.readIncome(e),
        }),
        () => {
          const form = A.sheets.moneyForm();
          return { title: 'Where do you stand today?', body: form.nodes, read: (e) => form.read(e) };
        },
        () => plans('loan', 'Any bank loans?', 'Car or personal loans with a fixed monthly payment.'),
        () => plans('card', 'Any card instalments?', 'Purchases your card split into monthly payments.'),
        () => plans('bnpl', 'Tabby or Tamara?', 'Anything you’re still paying off in parts.'),
        () => {
          const rows = A.sheets.subRows();
          return { title: 'What do you subscribe to?', body: [h('p', null, 'Tap the ones you pay for, then add what each costs.'), rows.nodes], read: () => rows.read() };
        },
        () => A.play.setupStep(),
        () => {
          let tone = null;
          return {
            title: 'How should I talk to you?',
            body: [segmented([['blunt', 'Blunt'], ['gentle', 'Gentle'], ['numbers', 'Numbers']], state.settings.tone, (t) => { tone = t; }, 'Tone'),
              h('p', null, 'Next, connect your bank texts on the Home screen so purchases add themselves, and paste the ones you’ve had since payday.')],
            next: 'Open Spend',
            read: () => (tone ? { tone } : {}),
          };
        },
      ];
      function draw(back) {
        const s = STEPS[step]();
        err.textContent = '';
        box.className = back ? 'step-back' : 'step-in';
        box.replaceChildren(
          h('div.setup-top', null,
            h('div.steps-bar', { role: 'img', 'aria-label': `Step ${step + 1} of ${STEPS.length}` }, STEPS.map((_, i) => h(`i${i <= step ? '.on' : ''}`))),
            manual && h('button.round', { id: 'setup-close', 'aria-label': 'Close', onclick: () => mine.close() }, icon('x'))),
          s.logo && h('div.lockup.big', null, window.SpendLogo.mark(), window.SpendLogo.word()),
          h('h1', null, s.title), h('div.setup-body', null, s.body), err,
          h('footer', null, s.first, h(`button.on-hero${s.first ? '.ghost' : ''}`, { id: 'setup-next' }, s.next || 'Continue'),
            step > 0 && h('button.on-hero.ghost', { onclick() { step--; draw(true); } }, 'Back'), step === 0 && h('button.on-hero.ghost', { id: 'setup-skip', onclick: done }, 'Skip setup')));
        box.querySelector('#setup-next').type = 'submit';
        mine.scrollTop = 0;
        mine.classList.remove('scrolled');
        box.onsubmit = async (ev) => {
          ev.preventDefault();
          const changes = s.read ? s.read(box.elements) : {};
          if (typeof changes === 'string') { err.textContent = changes; err.scrollIntoView({ block: 'nearest' }); return; }
          try {
            if (Object.keys(changes).length) await A.save(changes);
            if (step === STEPS.length - 1) { done(); A.confetti(); toast('All set'); return; }
            step++; draw();
          } catch (e) { err.textContent = e.message; }
        };
      }
      mine.addEventListener('scroll', () => mine.classList.toggle('scrolled', mine.scrollTop > 8), { passive: true });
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
      const known = s.salary || s.name || state.rows.length;
      if (seen || known) { if (dlg && !dlg.dataset.manual && known) dlg.close(); return; }
      if (!dlg) A.setup.start(S.user ? 1 : 0);
      else if (S.user && dlg.querySelector('#setup-sign-in')) A.setup.start(1);
    },
  };
})(window.App);
