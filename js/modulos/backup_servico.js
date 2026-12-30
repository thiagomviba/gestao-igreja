import * as base from '../dados/base.js';
import * as pasta from '../dados/pasta_backup.js';
import { carimbo } from '../nucleo/datas.js';

const ESPERA = 30_000;
let temporizador = null;
let porGuardar = false;
let geracao = 0;
let emCurso = Promise.resolve();
const ouvintes = new Set();

const notificar = (erro) => { for (const f of ouvintes) f(erro); };
export const aoMudar = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
export const haPorGuardar = () => porGuardar;

export async function iniciar() {
  parar();
  porGuardar = (await base.situacao()).semBackup;
  if (porGuardar) agendar();
}

export function parar() {
  clearTimeout(temporizador);
  temporizador = null;
  porGuardar = false;
}

function agendar() {
  clearTimeout(temporizador);
  temporizador = setTimeout(async () => {
    if (!(await pasta.autorizada())) return;
    try { await naPasta('automatico'); } catch (e) { notificar(e); }
  }, ESPERA);
}

base.aoAlterar(() => {
  geracao++;
  porGuardar = true;
  agendar();
  notificar();
});

// Um backup de cada vez.
const emFila = (acao) => {
  const novo = emCurso.then(acao);
  emCurso = novo.catch(() => {});
  return novo;
};

async function concluir(ficheiro, tipo, destino, antes) {
  // Se algo mudou durante a cópia, essa alteração continua por guardar.
  const completo = antes === geracao;
  await base.registarBackup({ ficheiro, tipo, destino, completo });
  if (completo) { porGuardar = false; clearTimeout(temporizador); }
  notificar();
  return ficheiro;
}

export const naPasta = (tipo) => emFila(async () => {
  const antes = geracao;
  const bytes = await base.exportar();
  const ficheiro = await pasta.gravar(`backup_igreja_${carimbo()}`, bytes);
  return concluir(ficheiro, tipo, 'pasta', antes);
});

export const descarregar = (tipo) => emFila(async () => {
  const antes = geracao;
  const bytes = await base.exportar();
  const ficheiro = `backup_igreja_${carimbo()}.db`;
  const endereco = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  const ligacao = document.createElement('a');
  ligacao.href = endereco;
  ligacao.download = ficheiro;
  ligacao.click();
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
  return concluir(ficheiro, tipo, 'descarga', antes);
});

/** Usa a pasta se estiver autorizada; senão, descarrega o ficheiro. */
export async function fazer(tipo) {
  if ((await pasta.autorizada()) || (await pasta.pedirAutorizacao())) return naPasta(tipo);
  return descarregar(tipo);
}
