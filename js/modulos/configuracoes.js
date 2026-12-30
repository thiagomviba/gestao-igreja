import { guardarIgreja, obterIgreja } from '../dados/repositorio_igreja.js';
import { avisar, el } from '../nucleo/dom.js';
import { formulario } from './acesso.js';

export async function ecraConfiguracoes(irPara, aoGuardar) {
  const igreja = await obterIgreja();
  const campo = (id, nome, tipo = 'text') => el('div', {},
    el('label', { for: id }, nome),
    el('input', { id, type: tipo, value: igreja?.[id] ?? '', autocomplete: 'off' }));
  return [
    el('h1', {}, 'Configurações'),
    el('section', {},
      el('h2', {}, 'Dados da igreja'),
      formulario([
        campo('nome', 'Nome da igreja'),
        campo('morada', 'Morada'),
        campo('telefone', 'Telefone', 'tel'),
        campo('pastor_nome', 'Nome do pastor'),
      ], 'Guardar dados', async (f) => {
        const dados = Object.fromEntries(['nome', 'morada', 'telefone', 'pastor_nome']
          .map((id) => [id, f.querySelector(`#${id}`).value.trim()]));
        if (!dados.nome) throw new Error('Escreva o nome da igreja.');
        await guardarIgreja(dados);
        avisar('Dados guardados.');
        await aoGuardar();
      })),
    el('p', { class: 'leve' }, 'Os cargos, departamentos e outras listas chegam na etapa 2.'),
  ];
}
