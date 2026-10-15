export function normalizeSearchText(value: string) {
  return value.normalize("NFKD")
    .toLocaleLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[\u0640]/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "ا")
    .replace(/\u0649/g, "ي")
    .replace(/\u0629/g, "ه")
    .replace(/\u0624/g, "و")
    .replace(/\u0626/g, "ي")
    .replace(/\u0621/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function editDistanceAtMost(left: string, right: string, limit: number) {
  if (Math.abs(left.length - right.length) > limit) return limit + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    let rowMinimum = row;
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      const distance = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + cost,
      );
      current.push(distance);
      rowMinimum = Math.min(rowMinimum, distance);
    }
    if (rowMinimum > limit) return limit + 1;
    previous = current;
  }
  return previous[right.length];
}

function arabicArticleVariant(token: string) {
  return /^[\u0600-\u06ff]+$/u.test(token) && token.startsWith("ال") && token.length > 4
    ? token.slice(2)
    : undefined;
}

export function fuzzySearchMatches(query: string, fields: Array<string | undefined | null>) {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length < 2) return false;
  const normalizedFields = fields.filter((value): value is string => Boolean(value)).map(normalizeSearchText).filter(Boolean);
  if (normalizedFields.some((field) => field.includes(normalizedQuery))) return true;

  const queryWords = normalizedQuery.split(" ").slice(0, 8);
  const fieldWords = normalizedFields.flatMap((field) => field.split(" ")).slice(0, 40);
  return queryWords.every((word) => {
    if (word.length < 4) return fieldWords.includes(word);
    const maxDistance = word.length <= 5 ? 1 : word.length <= 9 ? 2 : 3;
    return fieldWords.some((candidate) => {
      const articleVariant = arabicArticleVariant(candidate);
      return editDistanceAtMost(word, candidate, maxDistance) <= maxDistance ||
        Boolean(articleVariant && editDistanceAtMost(word, articleVariant, maxDistance) <= maxDistance);
    });
  });
}
