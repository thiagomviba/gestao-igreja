import * as base from '../dados/base.js';
import * as pasta from '../dados/pasta_backup.js';
import { dataHora } from '../nucleo/datas.js';
import { avisar, el, perguntar } from '../nucleo/dom.js';
import { formulario } from './acesso.js';
import * as servico from './backup_servico.js';

const TIPOS = {
  manual: 'Feito à mão', automatico: 'Automático', ao_sair: 'Ao sair',
  antes_de_restaurar: 'Antes de restaurar',
};

export async function ecraBackup(irPara, aoRestaurar) {
  const { semBackup, backups } = await base.situacao();
  const autorizada = await pasta.autorizada();
  const atualizar = () => irPara('backup');

  const tentar = (acao) => async () => {
    try { await acao(); await atualizar(); } catch (e) {
      if (e.name !== 'AbortError') avisar(e.message, true);
    }
  };

  const escolher = tentar(async () => {
    await pasta.escolher();
    avisar(`Backup guardado: ${await servico.naPasta('manual')}`);
  });

  const seccaoPasta = !pasta.suportada()
    ? el('p', {}, 'Este navegador não permite o backup automático numa pasta. Use o Chrome ou o Edge.')
    : [
      el('p', {}, pasta.nome()
        ? `Pasta escolhida: “${pasta.nome()}”.`
        : 'Escolha uma pasta deste computador. A app guarda lá uma cópia depois de cada conjunto de alterações.'),
      el('div', { class: 'acoes' },
        pasta.nome() && !autorizada && el('button', {
          class: 'principal',
          onclick: tentar(async () => {
            if (!(await pasta.pedirAutorizacao())) throw new Error('Sem autorização, o backup automático não funciona.');
          }),
        }, 'Autorizar pasta'),
        el('button', { class: pasta.nome() ? null : 'principal', onclick: escolher },
          pasta.nome() ? 'Mudar de pasta' : 'Escolher pasta')),
    ];

  const resultado = el('div');
  const verificar = async () => {
    const v = await base.verificar();
    const l = (nome, bom) => el('li', {}, el('span', { class: 'nome' }, nome),
      el('span', { class: `estado ${bom ? 'bom' : 'atencao'}` }, bom ? 'Passou' : 'Falhou'));
    resultado.replaceChildren(el('ul', { class: 'linhas' },
      l('Dados cifrados', v.cifrada), l('Base sem danos', v.integra),
      l('Ligações entre registos', v.relacoes), l('22 tabelas presentes', v.tabelas === 22)));
  };

  return [
    el('h1', {}, 'Backup'),
    el('section', {},
      el('p', { class: `estado ${semBackup ? 'atencao' : 'bom'}` },
        semBackup ? 'Há alterações sem backup.' : backups.length ? 'Todas as alterações têm backup.' : 'Ainda não há alterações para guardar.'),
      el('div', { class: 'acoes' },
        autorizada && el('button', {
          class: 'principal',
          onclick: tentar(async () => avisar(`Backup guardado: ${await servico.naPasta('manual')}`)),
        }, 'Fazer backup agora'),
        el('button', {
          onclick: tentar(async () => avisar(`Backup descarregado: ${await servico.descarregar('manual')}`)),
        }, 'Descarregar cópia'))),
    el('section', {}, el('h2', {}, 'Backup automático'), seccaoPasta),
    el('section', {},
      el('h2', {}, 'Restaurar um backup'),
      el('p', {}, 'Os dados atuais são substituídos pelos do ficheiro. Antes disso, a app guarda uma cópia do que tem agora.'),
      formulario([
        el('div', {}, el('label', { for: 'ficheiro' }, 'Ficheiro de backup'),
          el('input', { id: 'ficheiro', type: 'file', accept: '.db' })),
        el('div', {}, el('label', { for: 'senha' }, 'Palavra-passe do backup'),
          el('input', { id: 'senha', type: 'password', autocomplete: 'off' })),
      ], 'Restaurar backup', async (f) => {
        const [ficheiro] = f.ficheiro.files;
        if (!ficheiro) throw new Error('Escolha o ficheiro de backup.');
        const resposta = await perguntar({
          titulo: 'Substituir os dados atuais?',
          texto: `Vão ser usados os dados de “${ficheiro.name}”.`,
          opcoes: [{ nome: 'Restaurar backup', valor: 'sim', principal: true }, { nome: 'Cancelar', valor: '' }],
        });
        if (resposta !== 'sim') return;
        const bytes = new Uint8Array(await ficheiro.arrayBuffer());
        await servico.fazer('antes_de_restaurar');
        await base.restaurar(bytes, f.senha.value);
        await servico.iniciar();
        avisar('Backup restaurado.');
        await aoRestaurar();
      })),
    el('section', {},
      el('h2', {}, 'Últimos backups deste computador'),
      backups.length
        ? el('ul', { class: 'linhas' }, backups.map((b) => el('li', {},
          el('span', { class: 'nome' }, b.ficheiro),
          el('span', {}, b.destino === 'pasta' ? 'Pasta' : 'Transferências'),
          el('span', { class: 'leve' }, `${TIPOS[b.tipo] ?? b.tipo}, ${dataHora(`${b.criado_em.replace(' ', 'T')}Z`)}`))))
        : el('p', { class: 'leve' }, 'Os backups que fizer aparecem aqui.')),
    el('section', {},
      el('h2', {}, 'Verificar a base'),
      el('div', { class: 'acoes' }, el('button', { onclick: () => verificar().catch((e) => avisar(e.message, true)) }, 'Verificar agora')),
      resultado),
  ];
}
