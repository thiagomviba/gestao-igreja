import * as base from '../dados/base.js';
import * as pasta from '../dados/pasta_backup.js';
import { obterIgreja } from '../dados/repositorio_igreja.js';
import { el } from '../nucleo/dom.js';

const linha = (nome, estado, bom, explicacao) => el('li', {},
  el('span', { class: 'nome' }, nome),
  el('span', { class: `estado ${bom ? 'bom' : 'atencao'}` }, estado),
  el('span', { class: 'leve' }, explicacao));

export async function ecraInicio(irPara) {
  const [igreja, { semBackup }, autorizada, permanente] = await Promise.all([
    obterIgreja(), base.situacao(), pasta.autorizada(), navigator.storage.persisted(),
  ]);
  return [
    el('h1', {}, igreja?.nome ?? 'Início'),
    !igreja && el('div', { class: 'faixa' },
      el('span', {}, 'Comece por escrever os dados da igreja.'),
      el('button', { onclick: () => irPara('configuracoes') }, 'Preencher dados')),
    el('section', {},
      el('h2', {}, 'Onde estão os seus dados'),
      el('ul', { class: 'linhas' },
        linha('Este navegador', permanente ? 'Protegido' : 'Por proteger', permanente, permanente
          ? 'O navegador não apaga os dados sozinho. Limpar os dados do site continua a apagá-los.'
          : 'O navegador ainda pode apagar os dados se faltar espaço. Instalar a app ajuda a protegê-los.'),
        linha('Pasta neste computador',
          !autorizada ? 'Por ligar' : semBackup ? 'Backup em breve' : 'Em dia',
          autorizada && !semBackup,
          !autorizada ? 'Sem esta pasta não há backup automático.'
            : semBackup ? 'Há alterações novas. O backup é feito 30 segundos depois da última.'
              : `Todas as alterações estão guardadas em “${pasta.nome()}”.`),
        linha('Google Drive', 'Ainda não disponível', false, 'Chega na etapa da sincronização.')),
      el('div', { class: 'acoes' }, el('button', { onclick: () => irPara('backup') }, 'Ver backups'))),
  ];
}
