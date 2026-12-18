export const EVIDENCE_CONFIRM = 'confirm-evidence';

// Packing two equal groups, comparing two pots and reading two variants are symmetric.
const UNORDERED = new Set(['q01a-pack', 'q03a-test', 'q06a-compare']);
export const isUnorderedStep = (step) => !!step && UNORDERED.has(step.id);

export function evidencePreview(step, selection) {
  if (step?.kind !== 'evidence' || !step.observations || !Array.isArray(selection)) return null;
  const pool = step.options.filter((option) => option.id !== EVIDENCE_CONFIRM);
  if (selection.length > pool.length || new Set(selection).size !== selection.length ||
      selection.some((id) => !pool.some((option) => option.id === id))) return null;
  const missing = step.observations.required.filter((id) => !selection.includes(id));
  const rejected = step.observations.reject.filter((id) => selection.includes(id));
  return { ok: missing.length === 0 && rejected.length === 0, complete: missing.length === 0, missing, rejected };
}
