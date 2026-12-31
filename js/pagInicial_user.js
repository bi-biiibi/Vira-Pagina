
let todosOsLivros = [];
let generoSelecionado = "";
let categoriaSelecionada = "";
let pesquisaAtual = "";

document.addEventListener("DOMContentLoaded", () => {

    carregarUsuario();
    carregarLivros();
    configurarFiltros();

});


// CARREGAR USUÁRIO

async function carregarUsuario() {

    const saudacao = document.getElementById("saudacaoUsuario");
    const fotoCabecalho = document.getElementById("fotoCabecalho");

    try {

        const resposta = await fetch(
            "https://vira-pagina-backend.onrender.com/api/usuario",
            {
                credentials: "include"
            }
        );

        if (!resposta.ok) {
            throw new Error("Não foi possível identificar o usuário.");
        }

        const usuario = await resposta.json();

        console.log("Usuário:", usuario);

        saudacao.textContent =
            `Boa leitura, ${usuario.nome || "Usuário"}!`;

        if (fotoCabecalho && usuario.foto_perfil) {

            const caminhoFoto = "/" +
                usuario.foto_perfil.replace(/^\/+/, "");

            console.log("Caminho da foto:", caminhoFoto);

            fotoCabecalho.onload = () => {
                console.log("Foto carregada com sucesso!");
            };

            fotoCabecalho.onerror = () => {
                console.error(
                    "Erro ao carregar a foto:",
                    fotoCabecalho.src
                );
            };

            fotoCabecalho.src = caminhoFoto;

        }

    } catch (erro) {

        console.error("Erro ao carregar usuário:", erro);

        saudacao.textContent = "Boa leitura!";

    }

}


// CARREGAR LIVROS

async function carregarLivros() {

    const grade = document.getElementById("gradeLivros");

    try {

        const resposta = await fetch(
            "https://vira-pagina-backend.onrender.com/api/livros",
            {
                credentials: "include"
            }
        );

        if (!resposta.ok) {
            throw new Error("Não foi possível carregar os materiais.");
        }

        todosOsLivros = await resposta.json();

        aplicarFiltros();

    } catch (erro) {

        console.error("Erro ao carregar materiais:", erro);

        grade.textContent =
            "Não foi possível carregar os materiais.";

    }

}


// CONFIGURAR FILTROS

function configurarFiltros() {

    // GÊNEROS

    const botoesGeneros = document.querySelectorAll(".genero");

    botoesGeneros.forEach(botao => {

        botao.addEventListener("click", () => {

            generoSelecionado = botao.dataset.genero;

            botoesGeneros.forEach(item => {
                item.classList.remove("ativo");
            });

            botao.classList.add("ativo");

            aplicarFiltros();

        });

    });


    // CATEGORIAS

    const filtroCategoria = document.getElementById("filtroCategoria");

    filtroCategoria.addEventListener("change", () => {

        categoriaSelecionada = filtroCategoria.value;

        aplicarFiltros();

    });


    // PESQUISA

    const pesquisa = document.getElementById("pesquisa");

    pesquisa.addEventListener("input", () => {

        pesquisaAtual = pesquisa.value.trim().toLowerCase();

        aplicarFiltros();

    });


    // ABRIR E FECHAR MENU DE FILTROS

    const botaoFiltros = document.getElementById("botaoFiltros");
    const menuFiltros = document.getElementById("menuFiltros");

    botaoFiltros.addEventListener("click", () => {

        const aberto = menuFiltros.classList.toggle("aberto");

        botaoFiltros.setAttribute("aria-expanded", aberto);

    });


    // CARROSSEL DE GÊNEROS

    const listaGeneros = document.getElementById("listaGeneros");

    const botaoAnterior = document.getElementById("generoAnterior");
    const botaoProximo = document.getElementById("proximoGenero");

    // Avançar
    botaoProximo.addEventListener("click", () => {

        const primeiroGenero = listaGeneros.firstElementChild;

        listaGeneros.appendChild(primeiroGenero);

    });

    // Voltar
    botaoAnterior.addEventListener("click", () => {

        const ultimoGenero = listaGeneros.lastElementChild;

        listaGeneros.prepend(ultimoGenero);

    });


    // FORMULÁRIO DE PESQUISA

    document.getElementById("formPesquisa")
        .addEventListener("submit", event => {

            event.preventDefault();

            pesquisaAtual = pesquisa.value.trim().toLowerCase();

            aplicarFiltros();

        });

}


// APLICAR FILTROS

function aplicarFiltros() {

    const livrosFiltrados = todosOsLivros.filter(livro => {

        const correspondeGenero =
            generoSelecionado === "" ||
            livro.generos.includes(generoSelecionado);

        const correspondeCategoria =
            categoriaSelecionada === "" ||
            livro.categoria === categoriaSelecionada;

        const correspondePesquisa =
            livro.titulo.toLowerCase().includes(pesquisaAtual) ||
            livro.autor.toLowerCase().includes(pesquisaAtual);

        return (
            correspondeGenero &&
            correspondeCategoria &&
            correspondePesquisa
        );

    });

    exibirLivros(livrosFiltrados);

}


// EXIBIR LIVROS

function exibirLivros(livros) {

    const grade = document.getElementById("gradeLivros");
    const quantidade = document.getElementById("quantidadeLivros");
    const tituloCatalogo = document.getElementById("tituloCatalogo");

    grade.replaceChildren();

    quantidade.textContent =
        `${livros.length} material(is) encontrado(s)`;

    if (generoSelecionado) {
        tituloCatalogo.textContent = generoSelecionado;
    } else if (categoriaSelecionada) {
        tituloCatalogo.textContent = categoriaSelecionada + "s";
    } else {
        tituloCatalogo.textContent = "Catálogo";
    }

    if (livros.length === 0) {

        const mensagem = document.createElement("p");

        mensagem.classList.add("mensagem-catalogo");
        mensagem.textContent = "Nenhum material encontrado.";

        grade.appendChild(mensagem);

        return;

    }

    livros.forEach(livro => {

        const cartao = document.createElement("article");
        cartao.classList.add("livro-card");

        cartao.style.cursor = "pointer";

        cartao.addEventListener("click", () => {
            window.location.href = `livroDetalhes.html?id=${livro.id}`;
});

        const capa = document.createElement("img");

        capa.classList.add("capa-livro");
        capa.src = `https://vira-pagina-backend.onrender.com${livro.capa}`;
        capa.alt = `Capa de ${livro.titulo}`;
        capa.loading = "lazy";

        const titulo = document.createElement("h2");
        titulo.textContent = livro.titulo;

        const autor = document.createElement("p");
        autor.textContent = livro.autor;

        /* const categoria = document.createElement("span");
        categoria.classList.add("categoria-livro");
        categoria.textContent = livro.categoria;

        const generos = document.createElement("p");
        generos.classList.add("generos-livro");
        generos.textContent = livro.generos.join(" • "); */

        cartao.append(
            capa,
            titulo,
            autor/*,
            categoria,
            generos*/
        );

        grade.appendChild(cartao);

    });

}