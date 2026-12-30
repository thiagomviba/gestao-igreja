/** Cria um elemento. O texto entra sempre como texto, nunca como HTML. */
export function el(etiqueta, atributos = {}, ...filhos) {
  const no = document.createElement(etiqueta);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (nome.startsWith('on')) no.addEventListener(nome.slice(2), valor);
    else if (nome === 'value') no.value = valor;
    else no.setAttribute(nome, valor === true ? '' : valor);
  }
  no.append(...filhos.flat().filter((f) => f !== undefined && f !== null && f !== false));
  return no;
}

let temporizador;
export function avisar(texto, mau = false) {
  const caixa = document.getElementById('aviso');
  clearTimeout(temporizador);
  caixa.textContent = texto;
  caixa.classList.toggle('mau', mau);
  temporizador = setTimeout(() => { caixa.textContent = ''; }, mau ? 10000 : 4500);
}

/** Mostra uma pergunta e devolve o valor do botão escolhido ('' se for fechada). */
export function perguntar({ titulo, texto, opcoes }) {
  return new Promise((resolver) => {
    const caixa = el('dialog', { 'aria-labelledby': 'dlg-titulo' },
      el('h2', { id: 'dlg-titulo' }, titulo),
      el('p', {}, texto),
      el('div', { class: 'acoes' }, opcoes.map((o) => el('button', {
        type: 'button',
        class: o.principal ? 'principal' : null,
        onclick: () => caixa.close(o.valor),
      }, o.nome))));
    caixa.addEventListener('close', () => { caixa.remove(); resolver(caixa.returnValue); });
    document.body.append(caixa);
    caixa.showModal();
  });
}
