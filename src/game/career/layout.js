export const LAYOUT_CONFIRM = 'confirm-layout';

export function layoutPreview(step, selection) {
  const layout = step?.layout;
  if (step?.kind !== 'layout' || !layout || !Array.isArray(selection) || selection.length > layout.slots.length) return null;
  const slots = new Set();
  const totals = Object.fromEntries(layout.checks.map(({ id }) => [id, 0]));
  for (const id of selection) {
    const item = step.options.find((option) => option.id === id);
    if (!item || id === LAYOUT_CONFIRM || !layout.slots.some((slot) => slot.id === item.slot) || slots.has(item.slot)) return null;
    slots.add(item.slot);
    for (const metric of layout.checks) {
      const value = item.stats?.[metric.id];
      if (!Number.isFinite(value) || value < 0) return null;
      totals[metric.id] += value;
    }
  }
  const complete = slots.size === layout.slots.length;
  const checks = layout.checks.map((metric) => ({
    ...metric,
    met: (metric.min == null || totals[metric.id] >= metric.min) &&
      (metric.max == null || totals[metric.id] <= metric.max),
  }));
  return { totals, checks, complete, ok: complete && checks.every((check) => check.met) };
}
