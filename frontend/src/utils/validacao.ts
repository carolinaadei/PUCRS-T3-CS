/**
 * Regras de conta espelhadas do backend, para o formulário avisar antes de a API recusar
 * (ou quebrar):
 *  - app/domain/validation.py: senha com pelo menos 8 caracteres; nome não vazio;
 *    email no formato x@y.z;
 *  - bcrypt 5 (BcryptPasswordHasher) lança erro com senhas acima de 72 bytes, e a API
 *    responde 500. Letras acentuadas ocupam 2 bytes em UTF-8 e emojis, 4;
 *  - usuario_model.py: nome e email são VARCHAR(255).
 */
export const SENHA_MIN_CARACTERES = 8;
export const SENHA_MAX_BYTES = 72;
export const NOME_MAX = 255;
export const EMAIL_MAX = 255;

const codificador = new TextEncoder();

export function bytesUtf8(texto: string): number {
  return codificador.encode(texto).length;
}

export function erroSenha(senha: string): string | null {
  if (senha.length < SENHA_MIN_CARACTERES) {
    return `Use pelo menos ${SENHA_MIN_CARACTERES} caracteres.`;
  }
  if (bytesUtf8(senha) > SENHA_MAX_BYTES) {
    return 'Senha longa demais. Use até 72 caracteres simples; letras acentuadas e emojis contam em dobro ou mais.';
  }
  return null;
}

export function erroNome(nome: string): string | null {
  if (!nome.trim()) return 'Informe seu nome.';
  if (nome.length > NOME_MAX) return `Use no máximo ${NOME_MAX} caracteres.`;
  return null;
}

export function erroEmail(email: string): string | null {
  const limpo = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo)) return 'Informe um email válido.';
  if (limpo.length > EMAIL_MAX) return `Use no máximo ${EMAIL_MAX} caracteres.`;
  return null;
}

/** Erros por campo; vazio quando tudo está válido. */
export function validarCampos(
  regras: Record<string, string | null>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(regras).filter((par): par is [string, string] => par[1] !== null),
  );
}
