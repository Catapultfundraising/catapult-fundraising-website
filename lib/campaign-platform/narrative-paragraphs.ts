/** Presentation only: retain saved text; a pasted blank line is a paragraph boundary. */
export function narrativeParagraphs(value: string): string[] {
  return value.replace(/\r\n?/g, "\n").split(/\n[\t ]*\n+/).filter(part => part.trim().length > 0);
}
