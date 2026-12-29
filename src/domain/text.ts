/** "landing page" to "Landing page", for headings. */
export const sentenceCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** ["a", "b", "c"] to "a, b and c". */
export const joinWords = (words: string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
