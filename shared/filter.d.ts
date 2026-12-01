export const NAME_MAX: number;
export const BODY_MAX: number;
export function inspect(name: string, body: string, flags?: { allowEmpty?: boolean }): string | null;
export function fingerprint(text: string): string;
