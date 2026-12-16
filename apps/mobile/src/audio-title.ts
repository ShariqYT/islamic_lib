/** Format audio titles for display only; never alter stored names, paths or IDs. */
export function audioTitle(value: string): string {
  const trimmed = value.trim();
  const withoutExtension = trimmed.replace(/\.(?:mp3|m4a|m4b|m4p|mp4|aac|flac|wav|wave|ogg|oga|opus|aiff|aif|wma|amr|3gp|3g2|webm|mka|alac|ape|dsf|dff)$/i, '').trimEnd();
  return withoutExtension || 'Untitled recording';
}
