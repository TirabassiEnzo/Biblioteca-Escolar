"use strict";

/* ================= Modelo (POO) ================= */
const DISP = "Disponível", EMPR = "Emprestado";
const PRAZO = 7, MAX_RENOV = 2;
const somar = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fmt = (d) => (d ? d.toLocaleDateString("pt-BR") : "-");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

class Livro {                                   // RF01
  exemplares = [];
  constructor(isbn, titulo, editora, genero) { Object.assign(this, { isbn, titulo, editora, genero }); }
}

class Exemplar {                                // RF02, RF06, RF07
  #status = DISP;
  constructor(codigo, livro) { this.codigo = codigo; this.livro = livro; }
  get status() { return this.#status; }
  get disponivel() { return this.#status === DISP; }
  emprestar() {
    if (!this.disponivel) throw new Error(`O exemplar ${this.codigo} já está emprestado.`);
    this.#status = EMPR;
  }
  devolver() { this.#status = DISP; }
}

class Usuario {                                 // RF03
  #senha;
  constructor(id, nome, email, senha) { Object.assign(this, { id, nome, email }); this.#senha = senha; }
  confere(senha) { return this.#senha === senha; }
}

class Emprestimo {
  renovacoes = 0; dataDevolucao = null;
  constructor(leitor, exemplar) {
    this.leitor = leitor; this.exemplar = exemplar;
    this.dataEmprestimo = new Date();
    this.prevista = somar(this.dataEmprestimo, PRAZO);
  }
  get ativo() { return this.dataDevolucao === null; }
  renovar() {                                   // RF08
    if (this.renovacoes >= MAX_RENOV) throw new Error(`Limite de ${MAX_RENOV} renovações atingido.`);
    this.prevista = somar(this.prevista, PRAZO);
    this.renovacoes++;
  }
  finalizar() { this.dataDevolucao = new Date(); this.exemplar.devolver(); }   // RF07
}

class Leitor extends Usuario {                  // RF04
  historico = [];
  tipo = "Leitor";
  constructor(id, nome, email, senha, matricula) { super(id, nome, email, senha); this.matricula = matricula; }
  get login() { return this.matricula; }
  get registro() { return `Matrícula ${this.matricula}`; }
  ativo(ex) { return this.historico.find((e) => e.exemplar === ex && e.ativo); }
  solicitarEmprestimo(ex) {                     // RF05
    ex.emprestar();
    const e = new Emprestimo(this, ex);
    this.historico.push(e);
    return e;
  }
  devolver(ex) {
    const e = this.ativo(ex);
    if (!e) throw new Error("Não há empréstimo ativo para este exemplar.");
    e.finalizar();
  }
  renovar(ex) {
    const e = this.ativo(ex);
    if (!e) throw new Error("Não há empréstimo ativo para este exemplar.");
    e.renovar();
  }
}

class Bibliotecario extends Usuario {           // RF04, RF10
  tipo = "Bibliotecário";
  constructor(id, nome, email, senha, registroFuncional) { super(id, nome, email, senha); this.registroFuncional = registroFuncional; }
  get login() { return this.registroFuncional; }
  cadastrarUsuario(bib, usuario) {
    if (bib.usuarios.some((u) => u.tipo === usuario.tipo && u.login === usuario.login)) throw new Error(`Já existe um ${usuario.tipo.toLowerCase()} com ${usuario.login}.`);
    bib.usuarios.push(usuario);
  }
  get registro() { return `Registro ${this.registroFuncional}`; }
  cadastrarLivro(bib, isbn, titulo, editora, genero) {
    if (bib.livros.some((l) => l.isbn === isbn)) throw new Error(`O ISBN ${isbn} já está cadastrado.`);
    bib.livros.push(new Livro(isbn, titulo, editora, genero));
  }
  cadastrarExemplar(bib, isbn, codigo) {
    if (bib.exemplares().some((e) => e.codigo === codigo)) throw new Error(`O código ${codigo} já existe.`);
    const livro = bib.livros.find((l) => l.isbn === isbn);
    if (!livro) throw new Error("Selecione um livro.");
    livro.exemplares.push(new Exemplar(codigo, livro));
  }
  consultarEmprestimos(bib, leitorId) {
    return bib.leitores().filter((l) => !leitorId || l.id === leitorId).flatMap((l) => l.historico);
  }
}

class Biblioteca {
  livros = []; usuarios = []; #seq = 0;
  proximoId() { return ++this.#seq; }
  exemplares() { return this.livros.flatMap((l) => l.exemplares); }
  leitores() { return this.usuarios.filter((u) => u instanceof Leitor); }
  autenticar(tipo, login, senha) {
    const classe = tipo === "leitor" ? Leitor : Bibliotecario;
    return this.usuarios.find((u) => u instanceof classe && u.login === login && u.confere(senha)) ?? null;
  }
}

/* ================= Dados iniciais ================= */
const bib = new Biblioteca();
const marta = new Bibliotecario(bib.proximoId(), "Marta Souza", "marta@escola.edu.br", "1234", "RF-001");
const ana = new Leitor(bib.proximoId(), "Ana Lima", "ana@aluno.edu.br", "1234", "MAT-1001");
bib.usuarios.push(marta, ana);
[["978-85-359-0277-5", "Dom Casmurro", "Companhia das Letras", "Romance", ["DC-001", "DC-002"]],
 ["978-85-254-0001-1", "O Cortiço", "Ática", "Romance", ["OC-001"]],
 ["978-85-221-0002-2", "Memórias Póstumas de Brás Cubas", "Moderna", "Clássico", ["MP-001", "MP-002"]]]
  .forEach(([i, t, e, g, cods]) => { marta.cadastrarLivro(bib, i, t, e, g); cods.forEach((c) => marta.cadastrarExemplar(bib, i, c)); });

let atual = null;   // ninguém logado até passar pela tela de login

/* ================= Interface ================= */
const $ = (s) => document.querySelector(s);
const ehBib = () => atual instanceof Bibliotecario;

function aviso(msg, erro = false) {
  const el = $("#aviso");
  el.textContent = msg;
  el.className = "mostrar" + (erro ? " erro" : "");
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => (el.className = ""), 3200);
}

function tentar(fn, ok) {
  try { fn(); if (ok) aviso(ok); } catch (e) { aviso(e.message, true); }
  render();
}

function trocarView(nome) {
  document.querySelectorAll(".view").forEach((v) => (v.hidden = v.id !== nome));
  document.querySelectorAll("#menu button").forEach((b) => b.classList.toggle("ativo", b.dataset.view === nome));
  render();
}

function render() {
  document.body.dataset.papel = !atual ? "visitante" : ehBib() ? "bibliotecario" : "leitor";
  if (!atual) return;
  $("#nomeLogado").textContent = atual.nome;
  $("#papelLogado").textContent = `${atual.tipo} · ${atual.registro}`;

  // Se a view aberta ficou indisponível para o perfil, volta ao acervo
  const aberta = document.querySelector(".view:not([hidden])");
  const btn = document.querySelector(`#menu button[data-view="${aberta.id}"]`);
  if (btn && getComputedStyle(btn).display === "none") return trocarView("acervo");

  renderAcervo(); renderEmprestimos(); renderHistorico(); renderGerenciar(); renderUsuarios();
}

function renderAcervo() {
  const q = $("#busca").value.trim().toLowerCase();
  const livros = bib.livros.filter((l) => [l.titulo, l.genero, l.isbn, l.editora].some((t) => t.toLowerCase().includes(q)));
  $("#listaLivros").innerHTML = livros.length ? livros.map((l) => `
    <article class="livro"><div>
      <h3>${esc(l.titulo)}</h3>
      <p class="meta">${esc(l.editora)} · ${esc(l.genero)} · ISBN ${esc(l.isbn)}</p>
      <div class="exemplares">${l.exemplares.length ? l.exemplares.map((e) => `
        <div class="exemplar"><span>${esc(e.codigo)}</span>
          <span class="selo ${e.disponivel ? "" : "emprestado"}">${e.status}</span>
          ${!ehBib() && e.disponivel ? `<button class="btn pequeno" data-acao="emprestar" data-cod="${esc(e.codigo)}">Pegar emprestado</button>` : ""}
        </div>`).join("") : `<p class="meta">Nenhum exemplar cadastrado.</p>`}
      </div></div></article>`).join("") : `<p class="vazio">Nenhum livro encontrado.</p>`;
}

function tabelaEmprestimos(lista, { leitor = false, acoes = false } = {}) {
  if (!lista.length) return `<p class="vazio">Nenhum empréstimo por aqui ainda.</p>`;
  return `<table><thead><tr>
    ${leitor ? "<th>Leitor</th>" : ""}<th>Livro</th><th>Exemplar</th><th>Retirada</th><th>Devolução prevista</th><th>Renovações</th><th>Situação</th>${acoes ? "<th></th>" : ""}
  </tr></thead><tbody>${lista.map((e) => `<tr>
    ${leitor ? `<td>${esc(e.leitor.nome)}</td>` : ""}
    <td>${esc(e.exemplar.livro.titulo)}</td><td>${esc(e.exemplar.codigo)}</td>
    <td>${fmt(e.dataEmprestimo)}</td><td>${fmt(e.prevista)}</td><td>${e.renovacoes}</td>
    <td><span class="selo ${e.ativo ? "emprestado" : ""}">${e.ativo ? "Em andamento" : "Devolvido em " + fmt(e.dataDevolucao)}</span></td>
    ${acoes ? `<td class="acoes">${e.ativo ? `
      <button class="btn claro pequeno" data-acao="renovar" data-cod="${esc(e.exemplar.codigo)}">Renovar</button>
      <button class="btn pequeno" data-acao="devolver" data-cod="${esc(e.exemplar.codigo)}">Devolver</button>` : ""}</td>` : ""}
  </tr>`).join("")}</tbody></table>`;
}

function renderEmprestimos() {
  if (ehBib()) {
    $("#tituloEmprestimos").textContent = "Empréstimos dos usuários";
    const f = $("#filtroLeitor"), v = f.value;
    f.innerHTML = `<option value="">Todos os leitores</option>` + bib.leitores().map((l) => `<option value="${l.id}">${esc(l.nome)}</option>`).join("");
    f.value = v;
    $("#listaEmprestimos").innerHTML = tabelaEmprestimos(atual.consultarEmprestimos(bib, Number(f.value) || null), { leitor: true });
  } else {
    $("#tituloEmprestimos").textContent = "Meus empréstimos";
    $("#listaEmprestimos").innerHTML = tabelaEmprestimos(atual.historico.filter((e) => e.ativo), { acoes: true });
  }
}

function renderHistorico() {
  if (!ehBib()) $("#listaHistorico").innerHTML = tabelaEmprestimos([...atual.historico].reverse());
}

function renderGerenciar() {
  const sel = $("#selLivro"), v = sel.value;
  sel.innerHTML = bib.livros.map((l) => `<option value="${esc(l.isbn)}">${esc(l.titulo)}</option>`).join("");
  sel.value = v || (bib.livros[0]?.isbn ?? "");
}

function renderUsuarios() {
  $("#listaUsuarios").innerHTML = bib.usuarios.map((u) =>
    `<li><span><strong>${esc(u.nome)}</strong><br><span class="meta">${esc(u.email)}</span></span><span class="meta">${u.tipo}<br>${esc(u.registro)}</span></li>`).join("");
}

/* ================= Eventos ================= */
$("#menu").addEventListener("click", (e) => e.target.dataset.view && trocarView(e.target.dataset.view));
$("#busca").addEventListener("input", renderAcervo);
$("#filtroLeitor").addEventListener("change", renderEmprestimos);

document.addEventListener("click", (e) => {
  const { acao, cod } = e.target.dataset;
  if (!acao) return;
  const ex = bib.exemplares().find((x) => x.codigo === cod);
  if (acao === "emprestar") tentar(() => atual.solicitarEmprestimo(ex), `Empréstimo realizado. Devolva até ${fmt(somar(new Date(), PRAZO))}.`);
  if (acao === "devolver") tentar(() => atual.devolver(ex), "Exemplar devolvido.");
  if (acao === "renovar") tentar(() => atual.renovar(ex), "Empréstimo renovado.");
});

const dados = (form) => Object.fromEntries(new FormData(form));

$("#formLivro").addEventListener("submit", (e) => {
  e.preventDefault();
  const d = dados(e.target);
  tentar(() => { atual.cadastrarLivro(bib, d.isbn.trim(), d.titulo.trim(), d.editora.trim(), d.genero.trim()); e.target.reset(); }, "Livro cadastrado.");
});

$("#formExemplar").addEventListener("submit", (e) => {
  e.preventDefault();
  const d = dados(e.target);
  tentar(() => { atual.cadastrarExemplar(bib, d.isbn, d.codigo.trim()); e.target.codigo.value = ""; }, "Exemplar cadastrado.");
});

$("#tipoUsuario").addEventListener("change", (e) => {
  $("#rotuloExtra").firstChild.textContent = e.target.value === "leitor" ? "Matrícula " : "Registro funcional ";
});

$("#formUsuario").addEventListener("submit", (e) => {
  e.preventDefault();
  const d = dados(e.target);
  tentar(() => {
    const id = bib.proximoId(), [n, m, x] = [d.nome.trim(), d.email.trim(), d.extra.trim()];
    atual.cadastrarUsuario(bib, d.tipo === "leitor"
      ? new Leitor(id, n, m, d.senha, x)
      : new Bibliotecario(id, n, m, d.senha, x));
    e.target.reset();
  }, "Usuário cadastrado.");
});

/* ---------- Login e logout ---------- */
let tipoLogin = "leitor";
document.querySelectorAll(".aba").forEach((b) => b.addEventListener("click", () => {
  tipoLogin = b.dataset.tipo;
  const aluno = tipoLogin === "leitor";
  document.querySelectorAll(".aba").forEach((x) => x.classList.toggle("ativo", x === b));
  $("#rotuloId").textContent = aluno ? "Matrícula" : "Registro funcional";
  $("#formLogin button.primario").textContent = aluno ? "Entrar como aluno" : "Entrar como bibliotecário";
  $("#dica").textContent = aluno ? "Para testar: matrícula MAT-1001, senha 1234." : "Para testar: registro RF-001, senha 1234.";
}));

$("#formLogin").addEventListener("submit", (e) => {
  e.preventDefault();
  const d = dados(e.target);
  const u = bib.autenticar(tipoLogin, d.id.trim(), d.senha);
  if (!u) return aviso("Matrícula ou senha incorretas. Confira os dados e tente de novo.".replace("Matrícula", tipoLogin === "leitor" ? "Matrícula" : "Registro"), true);
  atual = u;
  e.target.reset();
  trocarView("acervo");
  aviso(`Olá, ${u.nome.split(" ")[0]}!`);
});

$("#sair").addEventListener("click", () => { atual = null; render(); });

render();
