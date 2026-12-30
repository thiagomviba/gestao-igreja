/*
 * Corre fora do ecrã e é o único ponto que toca no SQLite.
 *  - aparelho.db: dados só deste computador (nunca sai daqui)
 *  - igreja-a.db / igreja-b.db: a base da igreja. Um restauro escreve no
 *    ficheiro que não está em uso e só no fim troca, para nunca ficar a meio.
 */
import iniciarSqlite from '../../lib/sqlite3mc/sqlite3.js';

const LOCAL = '/aparelho.db';
const BASES = ['/igreja-a.db', '/igreja-b.db'];
const ESQUEMA = 1;

let sqlite;
let pool;
let vfs;
let local = null;
let base = null;
let senhaAtual = null;

class ErroApp extends Error {
  constructor(codigo, texto) { super(texto); this.codigo = codigo; }
}

async function iniciar() {
  sqlite = await iniciarSqlite();
  pool = await sqlite.installOpfsSAHPoolVfs({ name: 'igreja', initialCapacity: 12 });
  if (sqlite.capi.sqlite3mc_vfs_create(pool.vfsName, 0) !== 0) {
    throw new ErroApp('cifra', 'A cifra não está disponível neste navegador.');
  }
  vfs = `multipleciphers-${pool.vfsName}`;
}

const lerSql = async (nome) => {
  const r = await fetch(new URL(`../../sql/${nome}`, import.meta.url));
  if (!r.ok) throw new ErroApp('ficheiro', `Falta o ficheiro ${nome}.`);
  return r.text();
};

function abrirFicheiro(ficheiro, senha, onde = vfs) {
  const db = new sqlite.oo1.DB({ filename: ficheiro, flags: 'c', vfs: onde });
  try {
    if (!db.selectValue('PRAGMA cipher')) throw new ErroApp('cifra', 'A cifra não está disponível.');
    db.exec(`PRAGMA key = '${senha.replaceAll("'", "''")}'`);
    db.selectValue('SELECT count(*) FROM sqlite_master');
    db.exec('PRAGMA foreign_keys = ON');
    return db;
  } catch (e) {
    db.close();
    if (e.resultCode === sqlite.capi.SQLITE_NOTADB) {
      throw new ErroApp('senha', 'A palavra-passe não abre estes dados.');
    }
    throw e;
  }
}

const existe = () => pool.getFileNames().some((f) => BASES.includes(f));

function limpar() {
  fechar();
  for (const f of [...BASES, LOCAL]) for (const s of ['', '-journal']) pool.unlink(f + s);
}

function fechar() {
  base?.close();
  local?.close();
  base = local = senhaAtual = null;
}

async function criarLocal(senha) {
  local = abrirFicheiro(LOCAL, senha);
  const sql = await lerSql('local_v1.sql');
  local.transaction(() => {
    local.exec(sql);
    local.exec({
      sql: "INSERT INTO dispositivo(id, dispositivo_id, papel) VALUES (1, ?, 'secretaria')",
      bind: [crypto.randomUUID()],
    });
  });
}

function ativar(ficheiro) {
  local.exec({ sql: 'UPDATE dispositivo SET base_ativa = ? WHERE id = 1', bind: [ficheiro] });
}

/** Abre um backup em memória e confirma que é uma base desta app. */
function abrirBackup(bytes, senha) {
  const ficheiro = `/restauro-${crypto.randomUUID()}.db`;
  sqlite.capi.sqlite3_js_posix_create_file(ficheiro, bytes);
  let db;
  try {
    db = abrirFicheiro(ficheiro, senha, null);
    if (db.selectValue('PRAGMA integrity_check') !== 'ok') {
      throw new ErroApp('backup', 'O backup está danificado.');
    }
    const tabelas = db.selectValue(
      "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name IN ('igreja', 'membros', 'eventos')");
    const versao = db.selectValue('PRAGMA user_version');
    if (tabelas !== 3 || versao < 1) throw new ErroApp('backup', 'Este ficheiro não é um backup desta app.');
    if (versao > ESQUEMA) {
      throw new ErroApp('backup', 'Este backup foi feito numa versão mais recente. Atualize a app primeiro.');
    }
    return { db, ficheiro };
  } catch (e) {
    db?.close();
    apagarTemporario(ficheiro);
    if (e.codigo === 'senha') {
      throw new ErroApp('senha', 'A palavra-passe não abre este ficheiro, ou não é um backup desta app.');
    }
    throw e;
  }
}

function apagarTemporario(ficheiro) {
  const { wasm, capi } = sqlite;
  const p = capi.sqlite3_vfs_find('unix');
  wasm.exports.sqlite3__wasm_vfs_unlink?.(p, wasm.allocCString(ficheiro));
}

function copiarPara(origem, ficheiro, senha) {
  for (const s of ['', '-journal']) pool.unlink(ficheiro + s);
  const { capi } = sqlite;
  const destino = abrirFicheiro(ficheiro, senha);
  try {
    // O ficheiro tem de nascer cifrado antes de receber a cópia.
    destino.exec('CREATE TABLE arranque(x); DROP TABLE arranque;');
    const copia = capi.sqlite3_backup_init(destino.pointer, 'main', origem.pointer, 'main');
    if (!copia) throw new ErroApp('backup', 'Não foi possível iniciar o restauro.');
    const passo = capi.sqlite3_backup_step(copia, -1);
    const fim = capi.sqlite3_backup_finish(copia);
    if (passo !== capi.SQLITE_DONE || fim !== 0) throw new ErroApp('backup', 'O restauro não terminou.');
  } finally {
    destino.close();
  }
  const nova = abrirFicheiro(ficheiro, senha);
  if (nova.selectValue('PRAGMA integrity_check') !== 'ok') {
    nova.close();
    throw new ErroApp('backup', 'A base restaurada não passou na verificação.');
  }
  return nova;
}

const exigirBase = () => { if (!base) throw new ErroApp('fechada', 'A base está fechada.'); };

const comandos = {
  estado: () => ({ existe: existe(), aberta: !!base }),

  async criar({ senha }) {
    if (existe()) throw new ErroApp('existe', 'Já existe uma base neste computador.');
    limpar();
    try {
      await criarLocal(senha);
      const sql = await lerSql('base_v1.sql');
      base = abrirFicheiro(BASES[0], senha);
      base.transaction(() => base.exec(sql));
      ativar(BASES[0]);
      senhaAtual = senha;
    } catch (e) { limpar(); throw e; }
  },

  abrir({ senha }) {
    fechar();
    try {
      local = abrirFicheiro(LOCAL, senha);
      const ativa = local.selectValue('SELECT base_ativa FROM dispositivo WHERE id = 1');
      if (!ativa) {
        // A criação foi interrompida antes de haver dados.
        limpar();
        throw new ErroApp('incompleta', 'A criação da base não chegou ao fim. Comece de novo.');
      }
      base = abrirFicheiro(ativa, senha);
      senhaAtual = senha;
    } catch (e) { fechar(); throw e; }
  },

  fechar: () => fechar(),

  consultar({ sql, valores }) {
    exigirBase();
    return base.selectObjects(sql, valores);
  },

  /** Executa várias instruções como um todo: ou entram todas, ou nenhuma. */
  alterar({ instrucoes }) {
    exigirBase();
    local.exec('UPDATE dispositivo SET alteracoes_sem_backup = 1, alteracoes_por_publicar = 1 WHERE id = 1');
    base.transaction(() => {
      for (const { sql, valores } of instrucoes) base.exec({ sql, bind: valores });
    });
  },

  situacao() {
    exigirBase();
    return {
      semBackup: !!local.selectValue('SELECT alteracoes_sem_backup FROM dispositivo WHERE id = 1'),
      backups: local.selectObjects('SELECT ficheiro, tipo, destino, criado_em FROM registo_backups ORDER BY id DESC LIMIT 10'),
    };
  },

  exportar() {
    exigirBase();
    const ativa = local.selectValue('SELECT base_ativa FROM dispositivo WHERE id = 1');
    const bytes = pool.exportFile(ativa);
    // Prova que a cópia abre antes de a dar como boa.
    const { db, ficheiro } = abrirBackup(bytes, senhaAtual);
    db.close();
    apagarTemporario(ficheiro);
    return bytes;
  },

  registarBackup({ ficheiro, tipo, destino, completo }) {
    exigirBase();
    local.transaction(() => {
      local.exec({
        sql: 'INSERT INTO registo_backups(ficheiro, tipo, destino) VALUES (?, ?, ?)',
        bind: [ficheiro, tipo, destino],
      });
      if (completo) local.exec('UPDATE dispositivo SET alteracoes_sem_backup = 0 WHERE id = 1');
    });
  },

  /**
   * Com a base aberta: os dados do backup ficam com a palavra-passe atual.
   * Sem base: o computador passa a usar a palavra-passe do backup.
   */
  async restaurar({ bytes, senha }) {
    const primeiraVez = !base;
    if (primeiraVez && existe()) throw new ErroApp('fechada', 'Abra primeiro a base deste computador.');
    const origem = abrirBackup(bytes, senha);
    try {
      if (primeiraVez) {
        limpar();
        await criarLocal(senha);
        senhaAtual = senha;
      }
      const ativa = local.selectValue('SELECT base_ativa FROM dispositivo WHERE id = 1');
      const destino = ativa === BASES[0] ? BASES[1] : BASES[0];
      const nova = copiarPara(origem.db, destino, senhaAtual);
      base?.close();
      base = nova;
      local.exec({
        sql: `UPDATE dispositivo SET base_ativa = ?, alteracoes_sem_backup = 0,
              alteracoes_por_publicar = 1 WHERE id = 1`,
        bind: [destino],
      });
      if (ativa) pool.unlink(ativa);
    } catch (e) {
      if (primeiraVez) limpar();
      throw e;
    } finally {
      origem.db.close();
      apagarTemporario(origem.ficheiro);
    }
  },

  verificar() {
    exigirBase();
    const ativa = local.selectValue('SELECT base_ativa FROM dispositivo WHERE id = 1');
    const inicio = new TextDecoder('latin1').decode(pool.exportFile(ativa).slice(0, 15));
    return {
      cifrada: inicio !== 'SQLite format 3',
      integra: base.selectValue('PRAGMA integrity_check') === 'ok',
      relacoes: base.selectObjects('PRAGMA foreign_key_check').length === 0,
      tabelas: base.selectValue(
        "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"),
    };
  },
};

const pronto = iniciar();
pronto.catch(() => {});
let fila = Promise.resolve();

// Um pedido de cada vez, pela ordem em que chegam.
onmessage = ({ data: { id, comando, dados } }) => {
  fila = fila.then(async () => {
    try {
      await pronto;
      const resultado = await comandos[comando](dados ?? {});
      const mover = resultado instanceof Uint8Array ? [resultado.buffer] : [];
      postMessage({ id, resultado }, mover);
    } catch (e) {
      postMessage({ id, erro: { codigo: e.codigo ?? 'interno', texto: e.message } });
    }
  });
};
