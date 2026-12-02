"use strict";

// ===================== Constantes =====================
const STATUS = Object.freeze({
  DISPONIVEL: "Disponível",
  EMPRESTADO: "Emprestado",
});

const PRAZO_EMPRESTIMO_DIAS = 7;
const PRAZO_RENOVACAO_DIAS = 7;
const MAX_RENOVACOES = 2;

function somarDias(data, dias) {
  const nova = new Date(data);
  nova.setDate(nova.getDate() + dias);
  return nova;
}

const fmt = (d) => (d ? d.toLocaleDateString("pt-BR") : "-");

// ===================== Livro =====================
// RF01 – Cadastro de livros
class Livro {
  #exemplares = [];

  constructor(isbn, titulo, editora, genero) {
    if (!isbn || !titulo) throw new Error("ISBN e título são obrigatórios.");
    this.isbn = isbn;
    this.titulo = titulo;
    this.editora = editora;
    this.genero = genero;
  }

  get exemplares() {
    return [...this.#exemplares];
  }

  // RF02 – Um livro possui vários exemplares
  adicionarExemplar(exemplar) {
    if (this.#exemplares.some((e) => e.codigo === exemplar.codigo)) {
      throw new Error(`Exemplar ${exemplar.codigo} já cadastrado neste livro.`);
    }
    this.#exemplares.push(exemplar);
  }

  exemplaresDisponiveis() {
    return this.#exemplares.filter((e) => e.disponivel);
  }

  toString() {
    return `${this.titulo} (ISBN ${this.isbn}) – ${this.editora} – ${this.genero}`;
  }
}

// ===================== Exemplar =====================
// RF02 – Exemplares identificados individualmente por código
class Exemplar {
  #status = STATUS.DISPONIVEL;

  constructor(codigo, livro) {
    if (!codigo) throw new Error("Código do exemplar é obrigatório.");
    this.codigo = codigo;
    this.livro = livro;
  }

  get status() {
    return this.#status;
  }

  get disponivel() {
    return this.#status === STATUS.DISPONIVEL;
  }

  // RF06 – muda para "Emprestado"
  emprestar() {
    if (!this.disponivel) {
      throw new Error(`Exemplar ${this.codigo} não está disponível.`);
    }
    this.#status = STATUS.EMPRESTADO;
  }

  // RF07 – volta para "Disponível"
  devolver() {
    this.#status = STATUS.DISPONIVEL;
  }

  toString() {
    return `[${this.codigo}] ${this.livro.titulo} – ${this.#status}`;
  }
}

// ===================== Usuários =====================
// RF03 – Cadastro de usuários
class Usuario {
  constructor(id, nome, email) {
    if (new.target === Usuario) {
      throw new Error("Usuario é abstrata: use Leitor ou Bibliotecario.");
    }
    this.id = id;
    this.nome = nome;
    this.email = email;
  }
}

// RF04 – Leitor (matrícula)
class Leitor extends Usuario {
  #historico = [];

  constructor(id, nome, email, matricula) {
    super(id, nome, email);
    this.matricula = matricula;
  }

  // RF05 – Solicitar empréstimo de exemplar disponível
  solicitarEmprestimo(exemplar) {
    exemplar.emprestar(); // RF06 (lança erro se indisponível)
    const emprestimo = new Emprestimo(this, exemplar);
    this.#historico.push(emprestimo);
    return emprestimo;
  }

  // RF07 – Devolução
  devolver(exemplar) {
    const emprestimo = this.#historico.find(
      (e) => e.exemplar === exemplar && e.ativo
    );
    if (!emprestimo) {
      throw new Error(`${this.nome} não possui empréstimo ativo do exemplar ${exemplar.codigo}.`);
    }
    emprestimo.finalizar();
    return emprestimo;
  }

  // RF08 – Renovação
  renovar(exemplar) {
    const emprestimo = this.#historico.find(
      (e) => e.exemplar === exemplar && e.ativo
    );
    if (!emprestimo) {
      throw new Error(`${this.nome} não possui empréstimo ativo do exemplar ${exemplar.codigo}.`);
    }
    emprestimo.renovar();
    return emprestimo;
  }

  // RF09 – Histórico
  consultarHistorico() {
    return [...this.#historico];
  }
}

// RF04 – Bibliotecário (registro funcional)
class Bibliotecario extends Usuario {
  constructor(id, nome, email, registroFuncional) {
    super(id, nome, email);
    this.registroFuncional = registroFuncional;
  }

  // RF10 – Cadastrar livros
  cadastrarLivro(biblioteca, isbn, titulo, editora, genero) {
    return biblioteca.adicionarLivro(new Livro(isbn, titulo, editora, genero));
  }

  // RF10 – Cadastrar exemplares
  cadastrarExemplar(biblioteca, isbn, codigo) {
    const livro = biblioteca.buscarLivro(isbn);
    if (!livro) throw new Error(`Livro com ISBN ${isbn} não encontrado.`);
    const exemplar = new Exemplar(codigo, livro);
    livro.adicionarExemplar(exemplar);
    return exemplar;
  }

  // RF10 – Consultar empréstimos dos usuários
  consultarEmprestimos(leitor) {
    return leitor.consultarHistorico();
  }
}

// ===================== Empréstimo =====================
class Emprestimo {
  constructor(leitor, exemplar) {
    this.leitor = leitor;
    this.exemplar = exemplar;
    this.dataEmprestimo = new Date();
    this.dataPrevistaDevolucao = somarDias(this.dataEmprestimo, PRAZO_EMPRESTIMO_DIAS);
    this.dataDevolucao = null;
    this.renovacoes = 0;
  }

  get ativo() {
    return this.dataDevolucao === null;
  }

  renovar() {
    if (!this.ativo) throw new Error("Empréstimo já encerrado.");
    if (this.renovacoes >= MAX_RENOVACOES) {
      throw new Error(`Limite de ${MAX_RENOVACOES} renovações atingido.`);
    }
    this.dataPrevistaDevolucao = somarDias(this.dataPrevistaDevolucao, PRAZO_RENOVACAO_DIAS);
    this.renovacoes++;
  }

  finalizar() {
    if (!this.ativo) throw new Error("Empréstimo já encerrado.");
    this.dataDevolucao = new Date();
    this.exemplar.devolver();
  }

  toString() {
    const situacao = this.ativo ? "ATIVO" : `devolvido em ${fmt(this.dataDevolucao)}`;
    return (
      `${this.exemplar.livro.titulo} [${this.exemplar.codigo}] | ` +
      `retirada: ${fmt(this.dataEmprestimo)} | ` +
      `prevista: ${fmt(this.dataPrevistaDevolucao)} | ` +
      `renovações: ${this.renovacoes} | ${situacao}`
    );
  }
}

// ===================== Biblioteca (acervo e usuários) =====================
class Biblioteca {
  #livros = new Map();
  #usuarios = new Map();

  adicionarLivro(livro) {
    if (this.#livros.has(livro.isbn)) {
      throw new Error(`ISBN ${livro.isbn} já cadastrado.`);
    }
    this.#livros.set(livro.isbn, livro);
    return livro;
  }

  buscarLivro(isbn) {
    return this.#livros.get(isbn);
  }

  adicionarUsuario(usuario) {
    if (this.#usuarios.has(usuario.id)) {
      throw new Error(`Usuário ${usuario.id} já cadastrado.`);
    }
    this.#usuarios.set(usuario.id, usuario);
    return usuario;
  }

  buscarUsuario(id) {
    return this.#usuarios.get(id);
  }

  listarLivros() {
    return [...this.#livros.values()];
  }

  listarDisponiveis() {
    return this.listarLivros().flatMap((l) => l.exemplaresDisponiveis());
  }
}

// ===================== Demonstração =====================
function demo() {
  const biblioteca = new Biblioteca();

  const bibliotecaria = biblioteca.adicionarUsuario(
    new Bibliotecario(1, "Marta Souza", "marta@escola.edu.br", "RF-2024-01")
  );
  const ana = biblioteca.adicionarUsuario(
    new Leitor(2, "Ana Lima", "ana@aluno.edu.br", "MAT-1001")
  );

  // RF01 e RF02 / RF10
  bibliotecaria.cadastrarLivro(biblioteca, "978-85-359-0277-5", "Dom Casmurro", "Companhia das Letras", "Romance");
  bibliotecaria.cadastrarExemplar(biblioteca, "978-85-359-0277-5", "DC-001");
  const ex2 = bibliotecaria.cadastrarExemplar(biblioteca, "978-85-359-0277-5", "DC-002");

  console.log("== Disponíveis ==");
  biblioteca.listarDisponiveis().forEach((e) => console.log(String(e)));

  // RF05 e RF06
  console.log("\n== Empréstimo ==");
  const ex1 = biblioteca.buscarLivro("978-85-359-0277-5").exemplares[0];
  ana.solicitarEmprestimo(ex1);
  console.log(String(ex1));

  try {
    ana.solicitarEmprestimo(ex1); // já emprestado
  } catch (e) {
    console.log("Erro esperado:", e.message);
  }

  // RF08
  console.log("\n== Renovação ==");
  console.log(String(ana.renovar(ex1)));

  // RF07
  console.log("\n== Devolução ==");
  ana.devolver(ex1);
  console.log(String(ex1));

  ana.solicitarEmprestimo(ex2);

  // RF09 e RF10
  console.log("\n== Histórico da Ana (consultado pelo bibliotecário) ==");
  bibliotecaria.consultarEmprestimos(ana).forEach((e) => console.log(String(e)));
}

if (require.main === module) demo();

module.exports = { Livro, Exemplar, Usuario, Leitor, Bibliotecario, Emprestimo, Biblioteca, STATUS };
