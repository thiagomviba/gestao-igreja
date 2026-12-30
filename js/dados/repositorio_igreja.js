import { alterar, consultar } from './base.js';

export async function obterIgreja() {
  const [igreja] = await consultar('SELECT nome, morada, telefone, pastor_nome FROM igreja WHERE id = 1');
  return igreja ?? null;
}

export function guardarIgreja({ nome, morada, telefone, pastor_nome }) {
  return alterar({
    sql: `INSERT INTO igreja(id, nome, morada, telefone, pastor_nome) VALUES (1, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET nome = excluded.nome, morada = excluded.morada,
          telefone = excluded.telefone, pastor_nome = excluded.pastor_nome`,
    valores: [nome, morada || null, telefone || null, pastor_nome || null],
  });
}
