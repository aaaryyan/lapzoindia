import { slugify } from '../lib/utils.js';

// Works out which "model family" a product belongs to and which options (processor / RAM / storage) it is.
export function cpuLabel(text) {
  const s = String(text || '');
  let m = s.match(/core\s*(i[3579])/i);
  if (m) return `Core ${m[1].toLowerCase()}`;
  m = s.match(/ryzen\s*([3579])/i);
  if (m) return `Ryzen ${m[1]}`;
  return null;
}

export function variantMeta(p) {
  const none = { familySlug: null, familyTitle: null, cpu: null, ram: null, storage: null };
  if (p.category === 'Motherboards') {
    const m = String(p.title).match(/^(.*) - (Core i[3579]|Ryzen [3579])$/);
    const base = m ? m[1] : p.title;
    return { familySlug: `motherboard:${slugify(base)}`, familyTitle: base, cpu: m ? m[2] : cpuLabel(p.specs?.Processor), ram: null, storage: null };
  }
  if (p.category === 'Laptops' && p.brand && p.model) {
    const fam = `${p.brand} ${p.model}`;
    return {
      familySlug: `laptop:${slugify(fam)}`, familyTitle: `${fam} Laptop`,
      cpu: cpuLabel(p.specs?.Processor), ram: p.specs?.RAM || null, storage: p.specs?.Storage || null,
    };
  }
  return none;
}

const tuple = (r) => [r.opt_cpu ?? '', r.opt_ram ?? '', r.opt_storage ?? ''].join('|');
const better = (a, b) =>
  (Number(b.price) > 0) - (Number(a.price) > 0) || (b.stock > 0) - (a.stock > 0) || a.id - b.id;

// Pure planning step (no database access). rows: active, not-yet-merged products with family_slug set.
//  - "duplicate": same family and identical options -> one row kept, the other folded into it.
//    If both have a price and the prices differ, nothing is merged (the row is listed separately and reported).
//  - "superseded": a row with no processor option, no price and no stock, in a family that has processor options.
export function planMerges(rows) {
  const fams = new Map();
  for (const r of rows) {
    if (!r.family_slug) continue;
    if (!fams.has(r.family_slug)) fams.set(r.family_slug, []);
    fams.get(r.family_slug).push(r);
  }
  const merges = []; const separate = [];
  for (const members of fams.values()) {
    if (members.length < 2) continue;
    const gone = new Set();
    const byTuple = new Map();
    for (const r of members) { const k = tuple(r); byTuple.set(k, [...(byTuple.get(k) || []), r]); }
    for (const group of byTuple.values()) {
      if (group.length < 2) continue;
      group.sort(better);
      const keeper = group[0]; let keeperPrice = Number(keeper.price);
      for (const loser of group.slice(1)) {
        const lp = Number(loser.price);
        gone.add(loser.id);
        if (keeperPrice > 0 && lp > 0 && keeperPrice !== lp) { separate.push({ id: loser.id, keeperId: keeper.id }); continue; }
        if (!(keeperPrice > 0) && lp > 0) keeperPrice = lp;
        merges.push({ keeperId: keeper.id, loserId: loser.id, kind: 'duplicate', fillIds: [keeper.id] });
      }
    }
    const rest = members.filter((r) => !gone.has(r.id));
    const withCpu = rest.filter((r) => r.opt_cpu);
    if (withCpu.length) {
      for (const r of rest) {
        if (!r.opt_cpu && !(Number(r.price) > 0) && !(r.stock > 0)) {
          merges.push({ keeperId: withCpu[0].id, loserId: r.id, kind: 'superseded', fillIds: withCpu.map((x) => x.id) });
        }
      }
    }
  }
  return { merges, separate };
}
