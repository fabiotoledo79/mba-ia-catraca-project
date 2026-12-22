export type FormBody = Record<string, unknown> | undefined;

/** Lê um campo de formulário como texto, sem espaços nas pontas nem caracteres nulos. */
export function field(body: FormBody, name: string): string {
  const value = body?.[name];
  return typeof value === 'string' ? value.replaceAll('\0', '').trim() : '';
}
