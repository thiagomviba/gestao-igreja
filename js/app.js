import * as base from './dados/base.js';
import * as pasta from './dados/pasta_backup.js';
import { obterIgreja } from './dados/repositorio_igreja.js';
import { ecraAbrir, ecraBloqueado, ecraPrimeiraVez } from './modulos/acesso.js';
import { ecraBackup } from './modulos/backup.js';
import * as servico from './modulos/backup_servico.js';
import { ecraConfiguracoes } from './modulos/configuracoes.js';
import { ecraInicio } from './modulos/inicio.js';
import { avisar, el, perguntar } from './nucleo/dom.js';

const raiz = document.getElementById('app');
const mostrar = (...nos) => raiz.replaceChildren(...nos);

const emBreve = (titulo, texto) => () => [el('h1', {}, titulo), el('p', {}, texto)];

const SECCOES = {
  inicio: { nome: 'Início', ecra: ecraInicio },
  cadastro: { nome: 'Cadastro', ecra: emBreve('Cadastro', 'Os membros e visitantes chegam na etapa 3.') },
  consultas: { nome: 'Consultas', ecra: emBreve('Consultas', 'Os aniversariantes e os filtros chegam na etapa 6.') },
  agenda: { nome: 'Agenda', ecra: emBreve('Agenda', 'O calendário chega na etapa 7.') },
  documentos: { nome: 'Documentos', ecra: emBreve('Documentos', 'As cartas e a carteirinha chegam na etapa 8.') },
  backup: { nome: 'Backup', ecra: (ir) => ecraBackup(ir, entrar) },
  configuracoes: { nome: 'Configurações', ecra: (ir) => ecraConfiguracoes(ir, atualizarNome) },
};

let atual = null;
let nomeIgreja;
let folha;
let pedido = 0;

async function atualizarNome() {
  nomeIgreja.textContent = (await obterIgreja())?.nome ?? 'Gestão da Igreja';
}

async function irPara(chave) {
  const este = ++pedido;
  const mudou = atual !== chave;
  atual = chave;
  for (const b of raiz.querySelectorAll('.menu [data-seccao]')) {
    if (b.dataset.seccao === chave) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  try {
    const nos = await SECCOES[chave].ecra(irPara);
    if (este !== pedido) return;
    folha.replaceChildren(...nos.filter(Boolean));
    if (mudou) folha.scrollTop = 0;
  } catch (e) {
    avisar(e.message, true);
  }
}

async function sair() {
  let escolha = 'sem';
  if (servico.haPorGuardar()) {
    escolha = await perguntar({
      titulo: 'Fazer backup antes de sair?',
      texto: 'Há alterações que ainda só existem neste navegador.',
      opcoes: [
        { nome: 'Fazer backup agora', valor: 'com', principal: true },
        { nome: 'Sair sem backup', valor: 'sem' },
        { nome: 'Cancelar', valor: '' },
      ],
    });
  }
  if (!escolha) return;
  try {
    if (escolha === 'com') avisar(`Backup guardado: ${await servico.fazer('ao_sair')}`);
  } catch (e) {
    avisar(`O backup falhou e a app continua aberta. ${e.message}`, true);
    return;
  }
  servico.parar();
  await base.fechar();
  atual = null;
  mostrar(ecraAbrir(entrar));
}

async function entrar() {
  nomeIgreja = el('strong');
  folha = el('main', { tabindex: '-1' });
  mostrar(el('div', { class: 'estrutura' },
    el('nav', { class: 'menu', 'aria-label': 'Secções' },
      nomeIgreja,
      Object.entries(SECCOES).map(([chave, s]) => el('button', {
        type: 'button', 'data-seccao': chave, onclick: () => irPara(chave),
      }, s.nome)),
      el('button', { type: 'button', class: 'sair', onclick: sair }, 'Sair')),
    folha));
  await servico.iniciar();
  await atualizarNome();
  navigator.storage.persist().then(() => { if (atual === 'inicio') irPara('inicio'); });
  await irPara('inicio');
}

servico.aoMudar((erro) => {
  if (erro) avisar(`O backup automático falhou. ${erro.message}`, true);
  if (atual === 'inicio') irPara('inicio');
});

window.addEventListener('beforeunload', (ev) => {
  if (servico.haPorGuardar()) ev.preventDefault();
});

function prepararOffline() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').then((registo) => {
    const propor = () => {
      if (!registo.waiting || !navigator.serviceWorker.controller || document.querySelector('.nova-versao')) return;
      document.body.append(el('dialog', { class: 'nova-versao', open: true },
        el('p', {}, 'Há uma versão nova da app.'),
        el('div', { class: 'acoes' },
          el('button', { class: 'principal', onclick: () => registo.waiting.postMessage('ativar') }, 'Atualizar app'),
          el('button', { onclick: (e) => e.target.closest('dialog').remove() }, 'Mais tarde'))));
    };
    propor();
    registo.addEventListener('updatefound', () => {
      registo.installing?.addEventListener('statechange', propor);
    });
  }).catch(() => avisar('A app ainda não consegue abrir sem internet.', true));
  let tinhaControlo = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (tinhaControlo) location.reload();
    tinhaControlo = true;
  });
}

/** Duas janelas a escrever na mesma base podiam estragá-la: só uma pode abrir. */
function unicaJanela() {
  return new Promise((resolver) => {
    navigator.locks.request('gestao-igreja', { ifAvailable: true }, (posse) => {
      resolver(!!posse);
      return posse ? new Promise(() => {}) : undefined;
    });
  });
}

async function arrancar() {
  if (!window.isSecureContext || !navigator.storage?.getDirectory || !navigator.locks) {
    mostrar(ecraBloqueado('Navegador não suportado', 'Abra a app no Chrome ou no Edge, num endereço que comece por https.'));
    return;
  }
  prepararOffline();
  if (!(await unicaJanela())) {
    mostrar(ecraBloqueado('A app já está aberta', 'Feche a outra janela ou separador e tente de novo.'));
    return;
  }
  base.iniciar();
  await pasta.carregar();
  const { existe } = await base.estado();
  mostrar(existe ? ecraAbrir(entrar) : ecraPrimeiraVez(entrar));
}

arrancar().catch((e) => {
  mostrar(ecraBloqueado('Não foi possível abrir a app', e.message));
});
