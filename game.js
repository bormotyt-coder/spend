// ═══════════════════════════════════════════════════════════════
// The rules of the game: hearts, XP, levels, badges, milestones and quests.
// No drawing and no storage here. Days are judged from your real spending, so
// fixing an entry fixes the game too. Milestones, once earned, are kept.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plan.js'), require('./stats.js'));
  else root.SpendGame = factory(root.SpendPlan, root.SpendStats);
})(typeof self !== 'undefined' ? self : this, function (L, T) {
  'use strict';

  const FULL = 5;                                 // hearts
  const XP = { day: 10, quest: 40, badge: 25, payday: 150, debt: 200, goal: { 25: 50, 50: 75, 75: 100, 100: 200 } };

  // The first three are there from the start; the others join as you level up.
  const CHARACTERS = [
    { id: 'fox', kind: 'Desert fox', name: 'Saffi', level: 1 },
    { id: 'falcon', kind: 'Falcon', name: 'Saqr', level: 1 },
    { id: 'coin', kind: 'Lucky coin', name: 'Fils', level: 1 },
    { id: 'cat', kind: 'Cat', name: 'Mishmish', level: 3 },
    { id: 'camel', kind: 'Camel', name: 'Toffee', level: 5 },
    { id: 'robot', kind: 'Robot', name: 'Beep', level: 8 },
  ];
  // What fills the room. By level, or by a milestone.
  const ITEMS = [
    { id: 'rug', name: 'Rug', level: 2 },
    { id: 'plant', name: 'Plant', level: 3 },
    { id: 'lamp', name: 'Floor lamp', level: 4 },
    { id: 'books', name: 'Bookshelf', level: 5 },
    { id: 'bed', name: 'Pet bed', level: 6 },
    { id: 'poster', name: 'Desert poster', level: 7 },
    { id: 'console', name: 'TV and console', level: 8 },
    { id: 'lights', name: 'String lights', level: 9 },
    { id: 'tank', name: 'Fish tank', level: 10 },
    { id: 'medal', name: 'Payday medal', from: 'payday', how: 'Reach payday in budget' },
    { id: 'trophy', name: 'Debt trophies', from: 'debt', how: 'Clear a debt' },
    { id: 'piggy', name: 'Golden piggy bank', from: 'goal', how: 'Finish a savings goal' },
  ];
  const BADGES = [
    { id: 'first', name: 'First step', how: 'Log your first purchase', art: 'receipt' },
    { id: 'auto', name: 'Hands free', how: 'Get a purchase from your bank texts', art: 'phone' },
    { id: 'streak3', name: 'Warming up', how: '3 days in a row within budget', art: 'flame' },
    { id: 'streak7', name: 'On fire', how: '7 days in a row within budget', art: 'flame', tint: 1 },
    { id: 'streak30', name: 'Unstoppable', how: '30 days in a row within budget', art: 'flame', tint: 2 },
    { id: 'payday1', name: 'Made it', how: 'Reach payday in budget', art: 'calendar' },
    { id: 'payday3', name: 'Hat-trick', how: 'Reach payday in budget 3 times', art: 'calendar', tint: 1 },
    { id: 'debt1', name: 'One down', how: 'Clear a debt', art: 'chain' },
    { id: 'debt3', name: 'Chain breaker', how: 'Clear 3 debts', art: 'chain', tint: 1 },
    { id: 'free', name: 'Debt-free', how: 'Clear every debt', art: 'trophy' },
    { id: 'saver', name: 'Quarter way', how: 'Save 25% of a goal', art: 'piggy' },
    { id: 'goal', name: 'Goal!', how: 'Finish a savings goal', art: 'piggy', tint: 1 },
    { id: 'quest1', name: 'Adventurer', how: 'Finish a weekly quest', art: 'scroll' },
    { id: 'quest5', name: 'Quest master', how: 'Finish 5 weekly quests', art: 'scroll', tint: 1 },
    { id: 'comeback', name: 'Comeback', how: 'Go from no hearts back to full', art: 'heart' },
    { id: 'friend', name: 'Best friends', how: 'Reach the top of the friendship bar', art: 'heart', tint: 1 },
    { id: 'catch', name: 'Coin catcher', how: 'Catch 25 in one round of Coin catch', art: 'coin' },
    { id: 'chef', name: 'Well fed', how: 'Give 10 treats', art: 'bowl' },
  ];

  // Friendship grows with attention, never with money, and is kept per character.
  // Each step teaches them a trick.
  const FRIEND = [0, 12, 35, 70, 120], BONDS = ['Just met', 'Friendly', 'Good friends', 'Close', 'Best friends'];
  const TRICKS = [{ id: 'wave', name: 'Wave', at: 1 }, { id: 'dance', name: 'Dance', at: 2 }, { id: 'spin', name: 'Spin', at: 3 }, { id: 'flip', name: 'Backflip', at: 4 }, { id: 'juggle', name: 'Juggle', at: 5 }];
  function friendship(g, who = g.who) {
    const points = (g.bond || {})[who] || 0;
    let level = 1;
    while (level < FRIEND.length && points >= FRIEND[level]) level++;
    const top = level === FRIEND.length, from = FRIEND[level - 1];
    return { points, level, name: BONDS[level - 1], top, into: top ? 1 : points - from, step: top ? 1 : FRIEND[level] - from };
  }
  // What changes when you pet, feed or play. Petting and playing only count so
  // much a day, so there's never a reason to sit there tapping.
  function interact(g, kind, today, score = 0) {
    const daily = Object.assign({ on: today, pets: 0, play: 0 }, g.daily && g.daily.on === today ? g.daily : null), out = { daily };
    let gain = 0;
    if (kind === 'pet' && daily.pets < 5) { gain = 1; daily.pets++; }
    if (kind === 'feed') { gain = 4; out.fed = (g.fed || 0) + 1; }
    if (kind === 'play') { gain = Math.min(10 - daily.play, Math.floor(score / 4)); daily.play += gain; out.top = Math.max(g.top || 0, score); }
    out.bond = Object.assign({}, g.bond, { [g.who]: ((g.bond || {})[g.who] || 0) + gain });
    return out;
  }

  // ── Coins and the shop ─────────────────────────────────────
  // Coins come from the same things as XP. Fixing an old entry can change them,
  // but never takes back what you've bought.
  const COINS = { start: 50, day: 10, quest: 30, payday: 100, debt: 150, goal: 100 };
  // One thing can be worn in each of head, face, neck and back.
  const OUTFITS = [
    { id: 'beanie', name: 'Beanie', slot: 'head', price: 40, set: 'Everyday' },
    { id: 'phones', name: 'Headphones', slot: 'head', price: 60, set: 'Everyday' },
    { id: 'glasses', name: 'Round glasses', slot: 'face', price: 30, set: 'Everyday' },
    { id: 'scarf', name: 'Woolly scarf', slot: 'neck', price: 30, set: 'Everyday' },
    { id: 'pack', name: 'Backpack', slot: 'back', price: 50, set: 'Everyday' },
    { id: 'ghutra', name: 'Ghutra and agal', slot: 'head', price: 80, set: 'Local' },
    { id: 'shades', name: 'Sunglasses', slot: 'face', price: 40, set: 'Local' },
    { id: 'fanscarf', name: 'Football scarf', slot: 'neck', price: 40, set: 'Local' },
    { id: 'bisht', name: 'Bisht', slot: 'back', price: 90, set: 'Local' },
    { id: 'crown', name: 'Crown', slot: 'head', price: 150, set: 'Dress-up' },
    { id: 'wizard', name: 'Wizard hat', slot: 'head', price: 80, set: 'Dress-up' },
    { id: 'space', name: 'Astronaut helmet', slot: 'head', price: 120, set: 'Dress-up' },
    { id: 'patch', name: 'Pirate patch', slot: 'face', price: 30, set: 'Dress-up' },
    { id: 'cape', name: 'Hero cape', slot: 'back', price: 70, set: 'Dress-up' },
  ];
  // 'match' follows your theme.
  const WALLS = [{ id: 'match', name: 'Match my theme', price: 0 }, { id: 'stripes', name: 'Stripes', price: 30 }, { id: 'brick', name: 'Brick', price: 40 }, { id: 'stars', name: 'Starry', price: 50 }, { id: 'arches', name: 'Arches', price: 70 }];
  const FLOORS = [{ id: 'match', name: 'Match my theme', price: 0 }, { id: 'checker', name: 'Checkerboard', price: 30 }, { id: 'carpet', name: 'Carpet', price: 40 }, { id: 'tiles', name: 'Patterned tiles', price: 60 }];
  const PLACES = [
    { id: 'home', name: 'The room' },
    { id: 'arcade', name: 'Arcade', from: 'quest', how: 'Finish a weekly quest' },
    { id: 'rooftop', name: 'Rooftop', from: 'payday', how: 'Reach payday in budget' },
    { id: 'camp', name: 'Desert camp', from: 'debt', how: 'Clear a debt' },
    { id: 'beach', name: 'Beach', from: 'goal', how: 'Finish a savings goal' },
  ];
  const goods = (kind) => ({ outfit: OUTFITS, wall: WALLS, floor: FLOORS })[kind];
  const owns = (g, kind, id) => { const x = goods(kind).find(i => i.id === id); return !!x && (!x.price || (g.owned || []).includes(`${kind}:${id}`)); };
  // The changes to save, or null if it can't be bought.
  function purchase(g, kind, id, coins) {
    const x = goods(kind).find(i => i.id === id);
    if (!x || owns(g, kind, id) || x.price > coins) return null;
    return Object.assign({ owned: [...(g.owned || []), `${kind}:${id}`], paid: (g.paid || 0) + x.price }, use(g, kind, id, true));
  }
  // Put something on or up. Outfits come off again if they're already on.
  function use(g, kind, id, on) {
    if (kind !== 'outfit') return { [kind]: id };
    const { slot } = OUTFITS.find(i => i.id === id), wear = Object.assign({}, g.wear);
    if (!on && wear[slot] === id) delete wear[slot]; else wear[slot] = id;
    return { wear };
  }

  // Total XP needed to be at a level: 0, 50, 150, 300, 500…
  const need = (level) => 25 * level * (level - 1);
  function levelFor(xp) { let n = 1; while (need(n + 1) <= xp) n++; return n; }

  const EMPTY = { on: true, who: null, name: '', since: null, level: 1, log: {}, badges: {}, quest: null, seen: '', bond: {}, fed: 0, daily: null, top: 0,
    owned: [], paid: 0, wear: {}, wall: 'match', floor: 'match', place: 'home', layout: {} };
  const gameOf = (settings) => Object.assign({}, EMPTY, settings.game);
  const spends = (items) => items.filter(t => t.kind === 'expense' && t.value !== null);

  // Every day since you chose a character: 'good', 'over', or null when it can't
  // be judged. A week without any entries isn't a good week, it's an untracked one.
  function record(items, settings, today) {
    const { since } = gameOf(settings);
    if (!since || since > today) return [];
    const logged = [...new Set(items.filter(t => t.kind !== 'review').map(t => t.date))].sort();
    const out = [];
    for (let start = L.periodStart(since, settings.payday); start <= today; start = L.shiftPeriod(start, 1)) {
      const end = L.shiftPeriod(start, 1);
      for (const d of T.days(items.filter(t => t.date >= start && t.date < end), settings, start, today)) {
        if (d.date < since || d.date > today) continue;
        const last = logged.filter(x => x <= d.date).pop();
        const tracked = last && T.daysBetween(last, d.date) < 7;
        out.push({ date: d.date, result: d.over ? 'over' : d.allowance === null || !tracked ? null : 'good' });
      }
    }
    return out;
  }

  // A day over costs a heart; two good days in a row win one back.
  // Today can cost you, but only counts as good once it's finished.
  function hearts(days, today) {
    let left = FULL, run = 0, streak = 0, best = 0, empty = false, comeback = false, good = 0;
    for (const d of days) {
      if (d.result === 'over') { left = Math.max(0, left - 1); run = streak = 0; if (!left) empty = true; }
      else if (d.result === 'good' && d.date < today) {
        good++; best = Math.max(best, ++streak);
        if (left < FULL && ++run === 2) { left++; run = 0; }
        if (left === FULL) { run = 0; if (empty) { comeback = true; empty = false; } }
      }
    }
    return { left, run, streak, best, comeback, good };
  }

  // ── Weekly quest ───────────────────────────────────────────
  // Seven days, counted from the day you started, picked from how you spend.
  function newQuest(items, settings, start) {
    const { since } = gameOf(settings), week = Math.floor(T.daysBetween(since, start) / 7);
    const from = L.addDays(start, -28);
    const recent = spends(items).filter(t => t.date >= from && t.date < start);
    const span = recent.length ? Math.min(28, T.daysBetween(recent.reduce((a, t) => t.date < a ? t.date : a, start), start)) : 0;
    const options = [{ kind: 'good', target: 5 }];
    for (const category of settings.watch || []) {
      const mine = recent.filter(t => t.category === category);
      const weekly = span >= 14 ? mine.reduce((a, t) => a + t.value, 0) / span * 7 : 0;
      if (mine.length >= 4) options.push({ kind: 'skip', target: 3, category });
      if (weekly >= 50) options.push({ kind: 'cap', target: Math.floor(weekly * .8 / 10) * 10, category });
    }
    return Object.assign({ start }, options[week % options.length]);
  }
  function questState(q, items, settings, days, today) {
    const end = L.addDays(q.start, 7), inside = items.filter(t => t.date >= q.start && t.date < end);
    const over = today >= end, mine = spends(inside).filter(t => t.category === q.category);
    const out = { over, daysLeft: Math.max(0, T.daysBetween(today, end)), of: q.target };
    if (q.kind === 'good') {
      out.now = Math.min(q.target, days.filter(d => d.date >= q.start && d.date < end && d.date < today && d.result === 'good').length);
      out.done = out.now >= q.target;
    } else if (q.kind === 'skip') {
      let run = 0, best = 0;
      for (let d = q.start; d < end && d < today; d = L.addDays(d, 1)) best = Math.max(best, run = mine.some(t => t.date === d) ? 0 : run + 1);
      out.now = Math.min(q.target, best >= q.target ? best : run);
      out.done = best >= q.target && inside.length > 0;
    } else {
      out.now = mine.reduce((a, t) => a + t.value, 0);
      out.broken = out.now > q.target;
      out.done = over && !out.broken && inside.length > 0;
    }
    return out;
  }

  // ── Everything at once ─────────────────────────────────────
  function read(items, settings, today) {
    const g = gameOf(settings), days = record(items, settings, today), h = hearts(days, today);
    const xp = h.good * XP.day + Object.values(g.log).reduce((a, e) => a + e.xp, 0) + Object.keys(g.badges).length * XP.badge;
    const level = Math.max(g.level || 1, levelFor(xp));      // levels are never lost
    const count = (kind) => Object.keys(g.log).filter(k => k.startsWith(`${kind}:`)).length;
    const wins = { payday: count('payday'), debt: count('debt'), goal: Object.keys(g.log).filter(k => /^goal:.*:100$/.test(k)).length, quest: count('quest') };
    const has = (item) => item.level ? level >= item.level : wins[item.from] > 0;
    return Object.assign(g, h, {
      days, xp, level, wins, into: Math.max(0, xp - need(level)), step: need(level + 1) - need(level),
      room: ITEMS.filter(has).map(i => i.id),
      friend: friendship(g),
      // Three to start with. The rest are earned by staying in budget.
      treats: Math.max(0, 3 + h.good + 3 * wins.quest + 5 * wins.payday + 5 * wins.debt - (g.fed || 0)),
      coins: Math.max(0, COINS.start + COINS.day * h.good + COINS.quest * wins.quest + COINS.payday * wins.payday + COINS.debt * wins.debt + COINS.goal * wins.goal - (g.paid || 0)),
      places: PLACES.filter(p => !p.from || wins[p.from] > 0).map(p => p.id),
      questNow: g.quest ? questState(g.quest, items, settings, days, today) : null,
    });
  }

  // Compares what you've done with what's been handed out. Returns the game to
  // save and the news to celebrate, or null when nothing has changed.
  function advance(items, settings, today) {
    const g = gameOf(settings);
    if (!g.on || !g.who || !g.since) return null;
    const before = read(items, settings, today), log = Object.assign({}, g.log), badges = Object.assign({}, g.badges), news = [];
    const win = (key, xp, text) => { if (!log[key]) { log[key] = { xp, on: today, text }; news.push({ type: key.split(':')[0], xp, text }); } };

    for (const d of settings.debts || []) {
      if (d.type !== 'cardbill' && d.count !== 0 && L.debtStatus(d, today).left === 0) win(`debt:${d.id}`, XP.debt, `${d.name} cleared`);
    }
    for (const goal of settings.goals || []) {
      if (!(goal.target > 0)) continue;
      const began = (goal.saved || 0) / goal.target, now = L.goalSaved(goal) / goal.target;
      for (const q of [25, 50, 75, 100]) if (began < q / 100 && now >= q / 100 - 1e-9) win(`goal:${goal.id}:${q}`, XP.goal[q], q === 100 ? `${goal.name} finished` : `${goal.name}: ${q}% saved`);
    }
    // A pay period counts if you played at least half of it and really logged.
    for (let p = L.periodStart(g.since, settings.payday), end; (end = L.shiftPeriod(p, 1)) <= today; p = end) {
      const mine = items.filter(t => t.date >= p && t.date < end);
      if (T.daysBetween(g.since > p ? g.since : p, end) < 15 || mine.length < 5) continue;
      const last = L.today(mine, settings, L.addDays(end, -1));
      if (last && last.pot > 0 && last.leftInPeriod >= 0) win(`payday:${L.planned(p)}`, XP.payday, 'Reached payday in budget');
    }
    // This week's quest, after settling the last one.
    let quest = g.quest;
    if (quest && questState(quest, items, settings, before.days, today).done) win(`quest:${quest.start}`, XP.quest, 'Weekly quest done');
    const week = L.addDays(g.since, Math.floor(T.daysBetween(g.since, today) / 7) * 7);
    if (!quest || quest.start !== week) quest = newQuest(items, settings, week);

    const wins = (kind) => Object.keys(log).filter(k => k.startsWith(`${kind}:`)).length;
    const debts = (settings.debts || []).filter(d => d.type !== 'cardbill');
    const earned = {
      first: items.some(t => t.kind === 'expense'), auto: items.some(t => t.row && t.row.source === 'sms' && t.kind === 'expense'),
      streak3: before.best >= 3, streak7: before.best >= 7, streak30: before.best >= 30,
      payday1: wins('payday') >= 1, payday3: wins('payday') >= 3, debt1: wins('debt') >= 1, debt3: wins('debt') >= 3,
      free: wins('debt') >= 1 && debts.length > 0 && debts.every(d => log[`debt:${d.id}`]),
      saver: wins('goal') >= 1, goal: Object.keys(log).some(k => /^goal:.*:100$/.test(k)),
      quest1: wins('quest') >= 1, quest5: wins('quest') >= 5, comeback: before.comeback,
      friend: Object.keys(g.bond || {}).some(id => friendship(g, id).top), catch: (g.top || 0) >= 25, chef: (g.fed || 0) >= 10,
    };
    for (const b of BADGES) if (earned[b.id] && !badges[b.id]) { badges[b.id] = today; news.push({ type: 'badge', id: b.id, text: b.name, sub: b.how, xp: XP.badge, art: b.art, tint: b.tint }); }

    const next = Object.assign({}, g, { log, badges, quest });
    const after = read(items, Object.assign({}, settings, { game: next }), today);
    next.level = after.level;
    if (after.level > g.level) {
      news.unshift({ type: 'level', level: after.level });
      for (const c of CHARACTERS) if (c.level > g.level && c.level <= after.level) news.push({ type: 'character', id: c.id, text: `${c.kind} unlocked` });
    }
    // `before` already counts today's XP, so level items are compared with the saved level.
    for (const item of ITEMS) {
      if (after.room.includes(item.id) && (item.level ? item.level > g.level : !before.room.includes(item.id))) news.push({ type: 'item', id: item.id, text: item.name });
    }
    for (const p of PLACES) if (after.places.includes(p.id) && !before.places.includes(p.id)) news.push({ type: 'place', id: p.id, text: p.name });
    // Once a day: how yesterday went.
    let yesterday = null;
    if (g.seen !== today) {
      next.seen = today;
      const y = before.days.find(d => d.date === L.addDays(today, -1));
      if (g.seen && y) yesterday = y.result;
    }
    if (JSON.stringify(next) === JSON.stringify(Object.assign({}, EMPTY, settings.game))) return null;
    return { game: next, news, yesterday };
  }

  return { COINS, OUTFITS, WALLS, FLOORS, PLACES, owns, purchase, use, TRICKS, FRIEND, friendship, interact, FULL, XP, CHARACTERS, ITEMS, BADGES, EMPTY, need, levelFor, gameOf, record, hearts, newQuest, questState, read, advance };
});
