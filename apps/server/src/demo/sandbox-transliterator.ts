import {
  DEFAULT_NORMALIZE_OPTIONS,
  normalizeUnit,
  splitUnits,
  type MappedUnit,
  type NormalizeOptions,
} from "../modules/moderation-engine/rules/normalize.js";
import {
  createDefaultTransliterator,
  createTableTransliterator,
  type Transliterator,
} from "../modules/moderation-engine/rules/transliterate.js";

const EXTRA_SANDBOX_READINGS: ReadonlyArray<readonly [string, string]> = [
  ["薇", "wei"],
  ["领", "ling"],
  ["福", "fu"],
  ["利", "li"],
  ["高", "gao"],
  ["仿", "fang"],
  ["广", "guang"],
  ["告", "gao"],
  ["免", "mian"],
  ["费", "fei"],
  ["赚", "zhuan"],
  ["米", "mi"],
  ["看", "kan"],
  ["图", "tu"],
  ["连", "lian"],
  ["接", "jie"],
  ["点", "dian"],
  ["击", "ji"],
  ["发", "fa"],
  ["送", "song"],
  ["加", "jia"],
  ["微", "wei"],
  ["信", "xin"],
];

/**
 * Local sandbox transliterator extending the built-in reading table with common demo CJK homophones
 * (`加薇信` -> `jiaweixin`) while sharing the exact same normalization options as the sandbox rule set.
 */
export function createSandboxTransliterator(
  normalization: NormalizeOptions = DEFAULT_NORMALIZE_OPTIONS,
): Transliterator {
  const base = createDefaultTransliterator(normalization);
  const extraMap = new Map<string, string>();
  for (const [rawKey, reading] of EXTRA_SANDBOX_READINGS) {
    const key = normalizeUnit(rawKey, normalization);
    if (key.length > 0 && !extraMap.has(key)) {
      extraMap.set(key, reading);
    }
  }
  const extra = createTableTransliterator(extraMap, normalization);

  return {
    normalization: base.normalization,
    available: true,
    transliterate(field, text) {
      let reading = "";
      let complete = true;
      const units: MappedUnit[] = [];
      for (const unit of splitUnits(text)) {
        const fromBase = base.transliterate(field, unit.raw);
        const chosen = fromBase.complete ? fromBase : extra.transliterate(field, unit.raw);
        if (!chosen.complete) {
          complete = false;
        }
        const emitted = chosen.mapped.text;
        units.push({
          start: reading.length,
          end: reading.length + emitted.length,
          srcStart: unit.srcStart,
          srcEnd: unit.srcEnd,
          field,
        });
        reading += emitted;
      }
      return {
        mapped: { text: reading, units },
        complete,
      };
    },
  };
}
