import type { JsonLdNode } from "@/lib/seo/json-ld";

/**
 * Renders one JSON-LD graph.
 *
 * `JSON.stringify` escapes `<` so content copied out of the database (a title
 * containing `</script>` or an entity such as `&amp;`) cannot close the tag and
 * inject markup into the page.
 */
export function JsonLd({ data }: { data: JsonLdNode }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
