/** Lembra-se da pasta de backups escolhida neste navegador. */
const abrirArmario = () => new Promise((resolver, rejeitar) => {
  const pedido = indexedDB.open('gestao-igreja', 1);
  pedido.onupgradeneeded = () => pedido.result.createObjectStore('ligacoes');
  pedido.onsuccess = () => resolver(pedido.result);
  pedido.onerror = () => rejeitar(pedido.error);
});

async function guardar(valor) {
  const db = await abrirArmario();
  await new Promise((resolver, rejeitar) => {
    const t = db.transaction('ligacoes', 'readwrite');
    t.objectStore('ligacoes').put(valor, 'pasta');
    t.oncomplete = resolver;
    t.onerror = () => rejeitar(t.error);
  });
  db.close();
}

async function ler() {
  const db = await abrirArmario();
  const valor = await new Promise((resolver, rejeitar) => {
    const p = db.transaction('ligacoes').objectStore('ligacoes').get('pasta');
    p.onsuccess = () => resolver(p.result);
    p.onerror = () => rejeitar(p.error);
  });
  db.close();
  return valor ?? null;
}

let pasta = null;

export const suportada = () => 'showDirectoryPicker' in window;
export const nome = () => pasta?.name ?? null;

export async function carregar() {
  pasta = suportada() ? await ler() : null;
}

export async function escolher() {
  pasta = await window.showDirectoryPicker({ id: 'backups', mode: 'readwrite', startIn: 'documents' });
  await guardar(pasta);
}

export async function autorizada() {
  return !!pasta && (await pasta.queryPermission({ mode: 'readwrite' })) === 'granted';
}

/** Tem de ser chamada a partir de um clique. */
export async function pedirAutorizacao() {
  return !!pasta && (await pasta.requestPermission({ mode: 'readwrite' })) === 'granted';
}

const existe = async (ficheiro) => {
  try {
    await pasta.getFileHandle(ficheiro);
    return true;
  } catch (e) {
    if (e.name === 'NotFoundError') return false;
    throw e;
  }
};

/** Grava sem nunca substituir um backup anterior e relê para confirmar. */
export async function gravar(nomeBase, bytes) {
  let ficheiro = `${nomeBase}.db`;
  for (let n = 2; await existe(ficheiro); n++) ficheiro = `${nomeBase}_${n}.db`;
  const destino = await pasta.getFileHandle(ficheiro, { create: true });
  const escrita = await destino.createWritable();
  await escrita.write(bytes);
  await escrita.close();
  const lido = new Uint8Array(await (await destino.getFile()).arrayBuffer());
  if (lido.length !== bytes.length || lido.some((b, i) => b !== bytes[i])) {
    throw new Error('O ficheiro gravado não ficou igual à base.');
  }
  return ficheiro;
}
