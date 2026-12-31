
import * as pdfjsLib from "./pdfjs/pdf.min.mjs";

// CONFIGURAÇÃO DO PDF.JS

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "/js/pdfjs/pdf.worker.min.mjs";


// IDENTIFICAR O MATERIAL PELA URL

const parametros = new URLSearchParams(window.location.search);
const livroId = parametros.get("id");

let dadosDetalhes = null;
let documentoPDF = null;
let volumeAtual = null;
let paginaAtual = 1;
let tarefaRenderizacao = null;
let estaFavoritado = false;
let estaEmLerMaisTarde = false;
let historicoAtualId = null;


// ELEMENTOS DO LEITOR

const leitorPDF = document.getElementById("leitorPDF");
const canvasPDF = document.getElementById("canvasPDF");
const contextoPDF = canvasPDF.getContext("2d");

const informacoesMaterial =
    document.querySelector(".informacoes-material");

const secaoVolumes =
    document.querySelector(".secao-volumes");


// INICIAR

if (!livroId || !/^\d+$/.test(livroId)) {
    alert("Material não identificado.");
} else {
    carregarDetalhes();
}

// CARREGAR USUÁRIO


async function carregarUsuario() {

    try {

        const resposta = await fetch("/api/usuario");

        if (!resposta.ok) {
            throw new Error("Não foi possível identificar o usuário.");
        }

        const usuario = await resposta.json();

        document.getElementById("saudacaoUsuario").textContent =
            `Boa leitura, ${usuario.nome}!`;

        document.getElementById("saudacaoLeitor").textContent =
            `Boa leitura, ${usuario.nome}!`;

    } catch (erro) {

        console.error("Erro ao carregar usuário:", erro);

        document.getElementById("saudacaoUsuario").textContent =
            "Boa leitura!";

        document.getElementById("saudacaoLeitor").textContent =
            "Boa leitura!";

    }

}

// VERIFICAR SE O LIVRO ESTÁ NOS FAVORITOS

async function verificarFavorito() {

    try {

        const resposta = await fetch(
            `/api/livros/${livroId}/favorito`
        );

        if (!resposta.ok) {
            throw new Error("Não foi possível verificar os favoritos.");
        }

        const dados = await resposta.json();

        estaFavoritado = dados.favorito;

        atualizarBotaoFavorito();

    } catch (erro) {

        console.error("Erro ao verificar favorito:", erro);

    }

}

// VERIFICAR SE O LIVRO ESTÁ EM LER MAIS TARDE

async function verificarLerMaisTarde() {

    try {

        const resposta = await fetch(
            `/api/livros/${livroId}/ler-mais-tarde`
        );

        if (!resposta.ok) {
            throw new Error("Não foi possível verificar a lista.");
        }

        const dados = await resposta.json();

        estaEmLerMaisTarde = dados.lerMaisTarde;

        atualizarBotaoLerMaisTarde();

    } catch (erro) {

        console.error("Erro ao verificar Ler mais tarde:", erro);

    }

}


// ATUALIZAR ÍCONE DE LER MAIS TARDE

function atualizarBotaoLerMaisTarde() {

    const botao = document.getElementById("btnLerMaisTarde");

    botao.classList.toggle("ativo", estaEmLerMaisTarde);

    botao.setAttribute("aria-pressed", estaEmLerMaisTarde);

    botao.querySelector(".texto-tooltip").textContent =
        estaEmLerMaisTarde
            ? "Remover de Ler mais tarde"
            : "Ler mais tarde";

}

// ADICIONAR OU REMOVER DE LER MAIS TARDE

document.getElementById("btnLerMaisTarde").addEventListener(
    "click",
    async () => {

        try {

            const resposta = await fetch(
                `/api/livros/${livroId}/ler-mais-tarde`,
                {
                    method: estaEmLerMaisTarde ? "DELETE" : "POST"
                }
            );

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem || "Não foi possível atualizar a lista."
                );
            }

            estaEmLerMaisTarde = dados.lerMaisTarde;

            atualizarBotaoLerMaisTarde();

        } catch (erro) {

            console.error("Erro ao atualizar Ler mais tarde:", erro);

            alert(erro.message);

        }

    }
);

// ATUALIZAR ÍCONE DE FAVORITO

function atualizarBotaoFavorito() {

    const botao = document.getElementById("btnFavorito");

    botao.classList.toggle("ativo", estaFavoritado);

    botao.setAttribute("aria-pressed", estaFavoritado);

    botao.querySelector(".texto-tooltip").textContent =
        estaFavoritado
            ? "Remover dos favoritos"
            : "Adicionar aos favoritos";

}

// ADICIONAR OU REMOVER DOS FAVORITOS

document.getElementById("btnFavorito").addEventListener(
    "click",
    async () => {

        try {

            const resposta = await fetch(
                `/api/livros/${livroId}/favorito`,
                {
                    method: estaFavoritado ? "DELETE" : "POST"
                }
            );

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem || "Não foi possível atualizar os favoritos."
                );
            }

            estaFavoritado = dados.favorito;

            atualizarBotaoFavorito();

        } catch (erro) {

            console.error("Erro ao atualizar favorito:", erro);

            alert(erro.message);

        }

    }
);

// CARREGAR OS DADOS DO MATERIAL

async function carregarDetalhes() {

    try {

        const resposta = await fetch(
            `/api/livros/${livroId}/detalhes`
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                dados.mensagem || "Erro ao carregar material."
            );
        }

        dadosDetalhes = dados;

        exibirMaterial(dados.material);
        exibirProgresso(dados.progresso);
        exibirVolumes(dados.volumes);

        await verificarFavorito();
        await verificarLerMaisTarde();

        carregarUsuario();

    } catch (erro) {

        console.error("Erro:", erro);
        alert(erro.message);

    }

}


// EXIBIR AS INFORMAÇÕES DO MATERIAL

function exibirMaterial(material) {

    document.getElementById("capaMaterial").src =
        material.capa || "../img/capa-indisponivel.png";

    document.getElementById("capaMaterial").alt =
        `Capa de ${material.titulo}`;

    document.getElementById("tituloMaterial").textContent =
        material.titulo;

    document.getElementById("autorMaterial").textContent =
        material.autor;

    document.getElementById("sinopseMaterial").textContent =
        material.sinopse || "Sinopse não cadastrada.";

    const areaGeneros =
        document.getElementById("generosMaterial");

    areaGeneros.innerHTML = "";

    material.generos.forEach(genero => {

        const etiqueta = document.createElement("span");

        etiqueta.textContent = genero;

        areaGeneros.appendChild(etiqueta);

    });

}


// EXIBIR O PROGRESSO GERAL

function exibirProgresso(progresso) {

    const barra =
        document.getElementById("progressoGeral");

    const botao =
        document.getElementById("btnLeitura");

    barra.style.width =
        `${progresso.porcentagem}%`;

    document.getElementById("porcentagemGeral").textContent =
        `${progresso.porcentagem}% concluído`;

    botao.textContent = progresso.leitura_iniciada
        ? "Continuar leitura"
        : "Começar leitura";

    document.getElementById("quantidadeVolumes").textContent =
        progresso.total_volumes;

    document.getElementById("volumesFinalizados").textContent =
        `${progresso.volumes_finalizados}/${progresso.total_volumes} Finalizados`;

}


// EXIBIR OS VOLUMES

function exibirVolumes(volumes) {

    const lista = document.getElementById("listaVolumes");

    lista.innerHTML = "";

    // Exibir a seção somente quando houver mais de um volume
    if (volumes.length <= 1) {
        secaoVolumes.hidden = true;
        return;
    }

    secaoVolumes.hidden = false;

    if (volumes.length === 0) {

        lista.textContent =
            "Este material ainda não possui volumes cadastrados.";

        return;
    }

    volumes.forEach(volume => {

        const cartao = document.createElement("div");

        cartao.className = "volume";

        // CAPA CLICÁVEL
        const capa = document.createElement("img");

        capa.className = "capa-volume";

        capa.src =
            volume.capa || "../img/capa-indisponivel.png";

        capa.alt = `Abrir PDF do volume ${volume.numero}`;

        capa.title = "Clique para abrir este volume";

        capa.setAttribute("role", "button");
        capa.setAttribute("tabindex", "0");

        // Abrir PDF ao clicar na capa
        capa.addEventListener("click", () => {
            abrirVolume(volume);
        });

        // Permitir abrir também pelo teclado
        capa.addEventListener("keydown", event => {

            if (event.key === "Enter" || event.key === " ") {

                event.preventDefault();
                abrirVolume(volume);

            }

        });

        // TÍTULO
        const titulo = document.createElement("h3");

        titulo.textContent =
            volume.titulo || `Volume #${volume.numero}`;

        // BARRA DE PROGRESSO
        const barra = document.createElement("div");

        barra.className = "barra-progresso-volume";

        const preenchimento = document.createElement("div");

        preenchimento.className =
            "progresso-volume-preenchido";

        preenchimento.style.width =
            `${volume.porcentagem}%`;

        barra.appendChild(preenchimento);

        // PORCENTAGEM
        const progresso = document.createElement("p");

        progresso.textContent =
            `${volume.porcentagem}% concluído`;

        // ADICIONAR ELEMENTOS AO CARTÃO
        cartao.appendChild(capa);
        cartao.appendChild(titulo);
        cartao.appendChild(barra);
        cartao.appendChild(progresso);

        // STATUS DE FINALIZAÇÃO
        if (volume.finalizado) {

            const status = document.createElement("p");

            status.className = "status-volume";
            status.textContent = "Finalizado";

            cartao.appendChild(status);

        }

        lista.appendChild(cartao);

    });

}



// BOTÃO PRINCIPAL DE LEITURA

document.getElementById("btnLeitura").addEventListener(
    "click",
    () => {

        if (!dadosDetalhes || dadosDetalhes.volumes.length === 0) {
            alert("Este material ainda não possui volumes cadastrados.");
            return;
        }

        const volume = dadosDetalhes.volumes.find(
            item => !item.finalizado
        ) || dadosDetalhes.volumes[0];

        abrirVolume(volume);

    }
);


// ABRIR UM VOLUME

async function abrirVolume(volume) {

    try {

        volumeAtual = volume;
        historicoAtualId = null;

        informacoesMaterial.hidden = true;
        secaoVolumes.hidden = true;

        leitorPDF.hidden = false;

        document.body.classList.add("modo-leitura");

        // Exibir o nome da obra, sem o nome do volume
        document.getElementById("tituloObra").textContent =
            dadosDetalhes.material.titulo;

        document.getElementById("tituloObra").textContent =
            dadosDetalhes.material.titulo;

        document.getElementById("paginaAnterior").disabled = true;
        document.getElementById("proximaPagina").disabled = true;

        document.getElementById("totalPaginas").textContent =
            "Carregando PDF...";

        const resposta = await fetch(
            `/api/volumes/${volume.id}/pdf`
        );

        if (!resposta.ok) {
            throw new Error("Não foi possível carregar o PDF.");
        }

        const arquivoPDF = await resposta.blob();

        const enderecoPDF = URL.createObjectURL(arquivoPDF);

        documentoPDF = await pdfjsLib.getDocument({
            url: enderecoPDF
        }).promise;

        document.getElementById("totalPaginas").textContent =
            `Página 1 de ${documentoPDF.numPages}`;

        const paginaSalva =
            Number(volume.ultima_pagina) || 1;

        paginaAtual = Math.min(
            Math.max(paginaSalva, 1),
            documentoPDF.numPages
        );

        document.getElementById("paginaAnterior").disabled = false;
        document.getElementById("proximaPagina").disabled = false;

        await renderizarPagina();

        await salvarProgresso(true);

    } catch (erro) {

        console.error("Erro ao abrir PDF:", erro);

        alert(erro.message);

        voltarDetalhes();

    }

}


// RENDERIZAR A PÁGINA DO PDF


async function renderizarPagina() {

    if (!documentoPDF) return;

    // Cancelar renderização anterior, se existir
    if (tarefaRenderizacao) {

        tarefaRenderizacao.cancel();

        try {
            await tarefaRenderizacao.promise;
        } catch (erro) {
            // Renderização anterior cancelada.
        }

        tarefaRenderizacao = null;

    }

    const pagina = await documentoPDF.getPage(paginaAtual);

    const areaVisualizacao =
        document.querySelector(".visualizador-pdf");

    // Espaço disponível para o PDF
    const larguraDisponivel =
        areaVisualizacao.clientWidth - 10;

    const alturaDisponivel =
        areaVisualizacao.clientHeight - 10;

    // Dimensões originais da página
    const viewportOriginal =
        pagina.getViewport({ scale: 1 });

    // Calcular escala considerando largura E altura
    const escala = Math.min(
        larguraDisponivel / viewportOriginal.width,
        alturaDisponivel / viewportOriginal.height,
        1.5
    );

    const viewport =
        pagina.getViewport({ scale: escala });

    // Melhor qualidade de renderização
    const resolucao = window.devicePixelRatio || 1;

    canvasPDF.width =
        Math.floor(viewport.width * resolucao);

    canvasPDF.height =
        Math.floor(viewport.height * resolucao);

    canvasPDF.style.width =
        `${viewport.width}px`;

    canvasPDF.style.height =
        `${viewport.height}px`;

    document.getElementById("paginaAnterior").disabled =
        paginaAtual <= 1;

    document.getElementById("proximaPagina").disabled =
        paginaAtual >= documentoPDF.numPages;

    // Renderizar PDF
    tarefaRenderizacao = pagina.render({

        canvasContext: contextoPDF,

        viewport: viewport,

        transform: resolucao !== 1
            ? [resolucao, 0, 0, resolucao, 0, 0]
            : null

    });

    await tarefaRenderizacao.promise;

    tarefaRenderizacao = null;

    // ATUALIZAR BACKGROUND COM A PÁGINA ATUAL
    const imagemFundo = canvasPDF.toDataURL("image/jpeg", 0.75);

    leitorPDF.style.setProperty(
        "--pagina-fundo",
        `url("${imagemFundo}")`
    );

    // ATUALIZAR BARRA DE PROGRESSO
    const porcentagem =
        (paginaAtual / documentoPDF.numPages) * 100;

    document.getElementById("progressoLeitor").style.width =
        `${porcentagem}%`;

    document.getElementById("totalPaginas").textContent =
        `Página ${paginaAtual} de ${documentoPDF.numPages}`;

}




// BOTÃO PÁGINA ANTERIOR

document.getElementById("paginaAnterior").addEventListener(
    "click",
    async () => {

        if (!documentoPDF || paginaAtual <= 1) return;

        paginaAtual--;

        await renderizarPagina();

        salvarProgresso();

    }
);


// BOTÃO PRÓXIMA PÁGINA

document.getElementById("proximaPagina").addEventListener(
    "click",
    async () => {

        if (
            !documentoPDF ||
            paginaAtual >= documentoPDF.numPages
        ) return;

        paginaAtual++;

        await renderizarPagina();

        salvarProgresso();

    }
);


// SALVAR O PROGRESSO NO BANCO


async function salvarProgresso(registrarAbertura = false) {

    if (!volumeAtual || !paginaAtual) return;

    try {

        const resposta = await fetch(
            `/api/volumes/${volumeAtual.id}/progresso`,
            {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    ultima_pagina: paginaAtual,
                    registrar_abertura: registrarAbertura,
                    historico_id: historicoAtualId
                })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                dados.mensagem || "Erro ao salvar o progresso."
            );
        }

        // Guardar o ID da sessão recém-criada
        if (registrarAbertura) {
            historicoAtualId = dados.historico_id;
        }

    } catch (erro) {

        console.error("Erro ao salvar progresso:", erro);

    }

}



// VOLTAR PARA OS DETALHES

document.getElementById("btnVoltar").addEventListener(
    "click",
    async () => {

        await salvarProgresso();

        voltarDetalhes();

        await carregarDetalhes();

    }
);



function voltarDetalhes() {

    if (documentoPDF) {

        documentoPDF.destroy();

        documentoPDF = null;

    }

    volumeAtual = null;
    historicoAtualId = null;

    leitorPDF.hidden = true;

    informacoesMaterial.hidden = false;
    secaoVolumes.hidden = false;

    // Remover modo de leitura
    document.body.classList.remove("modo-leitura");

    // Limpar background
    leitorPDF.style.removeProperty("--pagina-fundo");

}


window.addEventListener("resize", () => {

    if (documentoPDF && !leitorPDF.hidden) {

        renderizarPagina();

    }

});

