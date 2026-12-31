document.addEventListener("DOMContentLoaded", () => {

    // ELEMENTOS DAS ABAS
    const abaEu = document.getElementById("abaEu");
    const abaGrupo = document.getElementById("abaGrupo");

    const conteudoEu = document.getElementById("conteudoEu");
    const conteudoGrupo = document.getElementById("conteudoGrupo");

    // ALTERNAR ABAS
    function abrirAba(abaSelecionada) {

        const mostrarEu = abaSelecionada === "eu";

        abaEu.classList.toggle("ativa", mostrarEu);
        abaGrupo.classList.toggle("ativa", !mostrarEu);

        conteudoEu.classList.toggle("ativa", mostrarEu);
        conteudoGrupo.classList.toggle("ativa", !mostrarEu);

        abaEu.setAttribute("aria-selected", String(mostrarEu));
        abaGrupo.setAttribute("aria-selected", String(!mostrarEu));
    }

    abaEu.addEventListener("click", () => abrirAba("eu"));
    abaGrupo.addEventListener("click", () => abrirAba("grupo"));


    // FORMATAR DATA
    function formatarData(data) {

        if (!data) return {
            dia: "--",
            mes: "---"
        };

        const dataConvertida = new Date(data);

        if (Number.isNaN(dataConvertida.getTime())) {
            return {
                dia: "--",
                mes: "---"
            };
        }

        return {
            dia: String(dataConvertida.getDate()).padStart(2, "0"),
            mes: dataConvertida
                .toLocaleDateString("pt-BR", { month: "short" })
                .replace(".", "")
                .toUpperCase()
        };
    }


    // FORMATAR CAMINHO DA CAPA
    function caminhoCapa(capa) {

        if (!capa) return "../img/user.png";

        if (capa.startsWith("http") || capa.startsWith("/")) {
            return capa;
        }

        const nomeArquivo = capa.split(/[\\/]/).pop();

        return `/capas/${encodeURIComponent(nomeArquivo)}`;
    }


    // CRIAR ELEMENTO COM TEXTO SEGURO
    function criarElemento(tag, classe, texto = "") {

        const elemento = document.createElement(tag);

        if (classe) {
            elemento.className = classe;
        }

        elemento.textContent = texto;

        return elemento;
    }


    // CARREGAR INFORMAÇÕES DO USUÁRIO
    function carregarUsuario(usuario) {

        document.getElementById("nomeUsuario").textContent =
            usuario.nome || "Usuário";

        document.getElementById("grupoUsuario").textContent =
            usuario.grupo
                ? ` ${usuario.grupo}`
                : "Sem grupo";

        document.getElementById("saudacaoUsuario").textContent =
            `Boa leitura, ${usuario.nome || "Usuário"}!`;

        // CARREGAR FOTO NO PERFIL E NO CABEÇALHO
        const fotoPerfil = document.getElementById("fotoPerfil");
        const fotoCabecalho = document.getElementById("fotoCabecalho");

        const caminhoFoto = usuario.foto_perfil || "../img/user.png";

        [fotoPerfil, fotoCabecalho].forEach(foto => {

            if (!foto) return;

            foto.src = caminhoFoto;

            foto.onerror = () => {
                foto.src = "../img/user.png";
            };

        });
    }

    // CARREGAR ESTATÍSTICAS DO USUÁRIO
    function carregarEstatisticas(estatisticas) {

        document.getElementById("totalPaginas").textContent =
            Number(estatisticas.paginas_lidas || 0);

        document.getElementById("livrosLendo").textContent =
            Number(estatisticas.volumes_em_andamento || 0);

        document.getElementById("livrosLidos").textContent =
            Number(estatisticas.volumes_finalizados || 0);

        document.getElementById("livrosQueroLer").textContent =
            Number(estatisticas.livros_mais_tarde || 0);

        document.getElementById("totalFavoritos").textContent =
            Number(estatisticas.livros_favoritos || 0);
    }

    // CARREGAR HISTÓRICO
    
    function carregarHistorico(historico) {

        const lista = document.getElementById("listaHistorico");

        lista.replaceChildren();

        if (!historico || historico.length === 0) {

            lista.appendChild(
                criarElemento(
                    "p",
                    "mensagem-vazia",
                    "Você ainda não possui atividades de leitura."
                )
            );

            return;
        }

        historico.forEach(item => {

            const registro = criarElemento("article", "item-historico");

            const data = formatarData(item.data_evento);

            // DATA
            const caixaData = criarElemento("div", "data-historico");

            caixaData.appendChild(
                criarElemento("strong", "", data.dia)
            );

            caixaData.appendChild(
                criarElemento("span", "", data.mes)
            );

            // CAPA
            const capa = document.createElement("img");

            capa.className = "capa-historico";
            capa.src = caminhoCapa(item.capa);
            capa.alt = `Capa de ${item.volume_titulo || item.titulo || "livro"}`;

            capa.onerror = () => {
                capa.src = "../img/user.png";
            };

            // DETALHES
            const detalhes = criarElemento("div", "detalhes-historico");

            detalhes.appendChild(
                criarElemento("h3", "", "Histórico de leitura")
            );

            // LINHA COM TÍTULO E VOLUME
            const identificacaoLivro = criarElemento(
                "div",
                "identificacao-livro-historico"
            );

            // TÍTULO
            identificacaoLivro.appendChild(
                criarElemento("p", "titulo-historico", item.titulo || "Livro")
            );

            // VOLUME
            if (
                item.volume_numero !== null &&
                item.volume_numero !== undefined
            ) {

                const identificacaoVolume = item.volume_titulo
                    ? `Volume ${item.volume_numero} - ${item.volume_titulo}`
                    : `Volume ${item.volume_numero}`;

                identificacaoLivro.appendChild(
                    criarElemento("p", "volume-historico", identificacaoVolume)
                );
            }

            detalhes.appendChild(identificacaoLivro);

            // PROGRESSO INDIVIDUAL DA SESSÃO
            const totalPaginas = Number(item.total_paginas) || 0;
            const paginasLidas = Number(item.paginas_lidas) || 0;

            if (
                item.volume_id !== null &&
                item.volume_id !== undefined &&
                totalPaginas > 0 &&
                ["inicio", "retomada"].includes(item.tipo)
            ) {

                const porcentagem = Math.min(
                    100,
                    Math.max(0, Number(item.porcentagem) || 0)
                );

                // BARRA
                const barraContainer = criarElemento(
                    "div",
                    "barra-progresso-historico"
                );

                const barra = criarElemento(
                    "div",
                    "progresso-historico"
                );

                barra.style.width = `${porcentagem}%`;

                barraContainer.appendChild(barra);

                detalhes.appendChild(barraContainer);

                // PORCENTAGEM E PÁGINAS DA SESSÃO
                const dadosProgresso = criarElemento(
                    "div",
                    "dados-progresso-historico"
                );

                dadosProgresso.appendChild(
                    criarElemento(
                        "strong",
                        "porcentagem-historico",
                        `${porcentagem}%`
                    )
                );

                dadosProgresso.appendChild(
                    criarElemento(
                        "span",
                        "paginas-historico",
                        `${item.pagina_final}/${totalPaginas}`
                    )
                );

                detalhes.appendChild(dadosProgresso);
            }

            // ATIVIDADE
            if ([
                "favorito",
                "desfavorito",
                "ler_mais_tarde",
                "remover_ler_mais_tarde"
            ].includes(item.tipo)) {

                detalhes.appendChild(
                    criarElemento(
                        "p",
                        "tipo-atividade",
                        formatarTipo(item.tipo)
                    )
                );
            }

            registro.appendChild(caixaData);
            registro.appendChild(capa);
            registro.appendChild(detalhes);

            lista.appendChild(registro);

        });
    }


    // TRADUZIR TIPO DE ATIVIDADE
    function formatarTipo(tipo) {

        const tipos = {
            favorito: "Adicionou aos favoritos",
            desfavorito: "Removeu dos favoritos",

            ler_mais_tarde: "Adicionou à lista",
            remover_ler_mais_tarde: "Removeu da lista"
        };

        return tipos[tipo] || "Atividade de leitura";
    }


    // CARREGAR RANKING
    function carregarRanking(ranking, usuarioAtual) {

        const lista = document.getElementById("listaRanking");

        lista.replaceChildren();

        if (!ranking || ranking.length === 0) {

            lista.appendChild(
                criarElemento(
                    "p",
                    "mensagem-vazia",
                    "Ainda não existem participantes no ranking."
                )
            );

            return;
        }

        ranking.forEach(usuario => {

            const item = criarElemento("div", "item-ranking");

            if (Number(usuario.id) === Number(usuarioAtual.id)) {
                item.classList.add("primeiro-lugar");
            }

            const identificacao = criarElemento("div", "");

            identificacao.appendChild(
                criarElemento(
                    "strong",
                    "",
                    `${usuario.posicao}º lugar - ${usuario.nome}`
                )
            );

            const paginas = criarElemento(
                "span",
                "",
                `${usuario.paginas_lidas} páginas`
            );

            item.appendChild(identificacao);
            item.appendChild(paginas);

            lista.appendChild(item);
        });
    }

    // ALTERAR FOTO DE PERFIL
    const inputFoto = document.getElementById("inputFotoPerfil");
    const fotoPerfil = document.getElementById("fotoPerfil");

    if (inputFoto && fotoPerfil) {

        inputFoto.addEventListener("change", async function () {

            const arquivo = this.files[0];

            if (!arquivo) return;

            if (!arquivo.type.startsWith("image/")) {
                alert("Selecione um arquivo de imagem válido.");
                this.value = "";
                return;
            }

            // PRÉ-VISUALIZAÇÃO
            const imagemAnterior = fotoPerfil.src;
            const imagemTemporaria = URL.createObjectURL(arquivo);

            fotoPerfil.src = imagemTemporaria;

            try {

                const formulario = new FormData();
                formulario.append("fotoPerfil", arquivo);

                const resposta = await fetch("/api/perfil/foto", {
                    method: "POST",
                    body: formulario,
                    credentials: "include"
                });

                const dados = await resposta.json();

                if (!resposta.ok) {
                    throw new Error(dados.erro || "Erro ao salvar a foto.");
                }

                fotoPerfil.src = dados.foto_perfil;

                const fotoCabecalho = document.getElementById("fotoCabecalho");

                if (fotoCabecalho) {
                    fotoCabecalho.src = usuario.foto_perfil
                        ? `/${usuario.foto_perfil.replace(/^\/+/, "")}`
                        : "../img/user.png";
                }

            } catch (erro) {

                console.error("Erro ao alterar foto:", erro);

                fotoPerfil.src = imagemAnterior;

                alert("Não foi possível atualizar sua foto.");

            } finally {

                URL.revokeObjectURL(imagemTemporaria);
                inputFoto.value = "";
            }
        });
    }


    // CARREGAR PERFIL PELA API
    async function carregarPerfil() {

        try {

            const resposta = await fetch("/api/perfil", {
                method: "GET",
                credentials: "include"
            });

            if (!resposta.ok) {
                throw new Error("Não foi possível carregar o perfil.");
            }

            const dados = await resposta.json();

            carregarUsuario(dados.usuario);
            carregarEstatisticas(dados.estatisticas);
            carregarHistorico(dados.historico);
            carregarRanking(dados.ranking, dados.usuario);

        } catch (erro) {

            console.error("Erro ao carregar perfil:", erro);

            document.getElementById("listaHistorico").textContent =
                "Não foi possível carregar o histórico.";

            document.getElementById("listaRanking").textContent =
                "Não foi possível carregar o ranking.";
        }
    }

    carregarPerfil();

});