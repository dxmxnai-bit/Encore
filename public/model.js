export function reduceWorkout(w) {
  const at = Date.parse(w.start_time),
    ms = Date.parse(w.end_time) - at;
  if (!w.id || !Number.isFinite(ms) || ms <= 0 || !w.exercises?.length)
    return null;
  const pairs = new Map();
  const items = w.exercises.map((e) => {
    const p = e.superset_id;
    if (p != null && !pairs.has(p)) pairs.set(p, pairs.size + 1);
    return {
      id: e.exercise_template_id || e.title,
      name: e.title,
      group: pairs.get(p) || 0,
      types: e.sets.map((s) => s.type || "normal"),
    };
  });
  return { id: w.id, title: w.title, at, ms, items };
}
export function find(rows, limit, exercise, recent = false) {
  const groups = new Map();
  for (const w of rows) {
    if (exercise && !w.items.some((e) => e.id === exercise)) continue;
    const key = JSON.stringify(w.items.map((e) => [e.id, e.group, e.types]));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(w);
  }
  const compare = (a, b) => (recent ? b.at - a.at : b.ms - a.ms || b.at - a.at);
  return [...groups.values()]
    .map((all) => {
      all.sort((a, b) => a.at - b.at);
      const fits = all.filter((w) => w.ms <= limit * 60000).sort(compare);
      return { all, fits, first: fits[0] };
    })
    .filter((g) => g.first)
    .sort((a, b) => compare(a.first, b.first));
}
