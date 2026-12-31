/* Deterministic practice rounds. Native file handles never enter the practice save. */
(function (root) {
  'use strict';
  const kinds = ['paper', 'media', 'archive', 'cache'];
  const props = [
    { name: 'Fogli', kind: 'paper' },
    { name: 'Fotocamera', kind: 'media' },
    { name: 'Scatola', kind: 'archive' },
    { name: 'Carta stropicciata', kind: 'cache' },
    { name: 'Riviste', kind: 'paper' },
    { name: 'Audiocassetta', kind: 'media' },
  ];
  const categories = [
    ['Cucina','Bollitore','Tazza','Pentolino','Scolapasta','Mattarello','Ciotola'],
    ['Giochi','Orsetto','Trenino','Trottola','Paperella','Cubo rompicapo','Cavallino'],
    ['Giardino','Annaffiatoio','Margherita','Paletta','Cesoie','Terriccio','Guanti da lavoro'],
    ['Vestiti','Berretto','Stivaletti','Maglione','Sciarpa','Cappello','Muffole'],
    ['Frutta','Mela','Banane','Uva','Pera','Ananas','Arancia'],
    ['Musica','Violino','Tromba','Fisarmonica','Tamburello','Bongo','Armonica'],
    ['Sport','Pallone','Guantone da baseball','Racchetta','Palla da basket','Guantoni da boxe','Pattino'],
    ['Arte','Tavolozza','Pennelli','Acquerelli','Pastelli','Cavalletto','Tubetto di colore'],
    ['Attrezzi','Martello','Giratubi','Sega','Metro','Trapano','Cassetta degli attrezzi'],
    ['Dolci','Torta alle fragole','Biscotto','Cornetto','Tortina','Girella','Cioccolato'],
    ['Viaggi','Lente','Bussola','Mappa','Binocolo','Lanterna','Zaino'],
    ['Mare','Conchiglia','Stella marina','Corallo','Secchiello','Salvagente','Occhialini'],
  ];
  const extras = categories.flatMap(([kind,...names], row) =>
    names.map((name,i) => ({kind,name,art:6 + row*6 + i})));
  const spots = [
    [36, 70],
    [62, 65],
    [72, 77],
    [48, 82],
    [23, 59],
    [54, 54],
    [33, 85],
    [74, 52],
    [43, 58],
  ];
  function permute(values, seed) {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  // Keep the scatter fixed for a whole round, including undo and reload.
  let layout;
  function scatter(count, seed) {
    if (layout?.seed === seed && layout.points.length === count) return layout.points;
    const points = [];
    layout = {seed, points};
    const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
    // Four offset layers, with wider spacing towards the front of the room.
    for (let i=0; i<count; i++) {
      const slot = i % 18, row = Math.floor(slot / 6), col = slot % 6;
      const inset = [21, 13, 9][row];
      const x = inset + col * (100 - inset*2)/5 + (random()-.5)*8;
      const y = [55,70,85][row] + Math.abs(x-50)*[.32,.16,.025][row] + (random()-.5)*9;
      points.push([Math.max(6.5,Math.min(93.5,x)),Math.min(90.5,y)]);
    }
    return points;
  }
  function roundItems(round, pack = 0, seed = round) {
    if (pack) {
      const pool = pack === 4 ? extras : extras.slice((pack-1)*24, pack*24);
      const places = scatter(pool.length, seed);
      return permute(pool, 71*round).map((obj,i) => ({...obj, spot:places[i], id:'p'+i}));
    }
    const count = Math.min(5 + round, spots.length);
    const indices =
      round === 1
        ? [0, 1, 2, 3, 4, 5]
        : permute(
            Array.from({ length: count }, (_, i) => (i + round - 1) % 6),
            round * 71,
          );
    const places = scatter(count, seed);
    return indices.map((art, i) => ({ ...props[art], art, spot: places[i], id: 'p' + i }));
  }
  function restore(raw, pack = 0) {
    const seed = Number.isSafeInteger(raw?.seed) ? raw.seed : Math.floor(Math.random()*2**32);
    const fallback = { round: 1, history: [], pack, seed };
    if (
      !raw ||
      !Number.isSafeInteger(raw.round) ||
      raw.round < 1 ||
      raw.round > 100000 ||
      !Array.isArray(raw.history)
    )
      return fallback;
    const available = new Set(roundItems(raw.round, pack, seed).map((item) => item.id));
    const history = [];
    for (const batch of raw.history) {
      if (typeof batch?.toggle === 'string' && available.has(batch.toggle)) {
        // A legacy deposit move is not a sorting move. Return the item to the floor.
        continue;
      }
      if (!Array.isArray(batch) || !batch.length) return fallback;
      for (const id of batch) if (!available.delete(id)) return fallback;
      history.push(batch.slice());
    }
    return { round: raw.round, history, pack, seed };
  }
  function remaining(state) {
    const moved = new Set(state.history.filter(Array.isArray).flat());
    return roundItems(state.round, state.pack, state.seed).filter((item) => !moved.has(item.id));
  }
  function tidy(state, ids) {
    const chosen = new Set(ids);
    const batch = remaining(state)
      .filter((item) => chosen.has(item.id))
      .map((item) => item.id);
    return batch.length ? { ...state, history: [...state.history, batch] } : state;
  }
  function undo(state) {
    return { ...state, history: state.history.slice(0, -1) };
  }
  function decorateFiles(items) {
    return items.map((item, i) => {
      const art = { paper: 0, media: 1, archive: 2, cache: 3 }[item.kind];
      return { ...item, art, spot: spots[i % spots.length] };
    });
  }
  const model = { categories, kinds, props, spots, roundItems, restore, remaining, tidy, undo, decorateFiles };
  root.RoomGame = model;
  if (typeof module !== 'undefined') module.exports = model;
})(typeof window !== 'undefined' ? window : globalThis);
