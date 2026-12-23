import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('clima y dólar no mantienen encendido Render', () => {
  it('no programa consultas periódicas ni reintentos automáticos', () => {
    const codigo = readFileSync(new URL('./contexto-local.tsx', import.meta.url), 'utf8');
    expect(codigo).not.toMatch(/setTimeout|setInterval|requestAnimationFrame/);
  });
});
