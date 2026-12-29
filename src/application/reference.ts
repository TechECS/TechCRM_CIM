/** Referencia corta y legible a partir de un identificador. */
export const reference = (prefix: string, id: string) =>
  `${prefix}-${id.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase()}`;
