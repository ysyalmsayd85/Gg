/**
 * Serialize a value as script-embedded JSON-LD.
 *
 * P0 (FP-9.1): Next injects this through dangerouslySetInnerHTML inside a
 * <script type="application/ld+json"> element, so a book title / author /
 * description containing `</script>` could previously terminate the element
 * and inject markup. `JSON.stringify` alone does not escape `<`, `>`, `&`.
 * Escaping them as `\uXXXX` sequences keeps the payload valid JSON (parsers
 * decode `\u003c` back to `<` when reading the value) while making it
 * impossible for the HTML parser to see a closing tag or an entity.
 */
export function toJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
}