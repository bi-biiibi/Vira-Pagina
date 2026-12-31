
document.addEventListener("DOMContentLoaded", () => {

    const formPesquisa = document.getElementById("formPesquisa");
    const pesquisaMaterial = document.getElementById("pesquisaMaterial");
    const resultadosPesquisa = document.getElementById("resultadosPesquisa");
    const botaoExcluir = document.getElementById("botaoExcluir");

    let materialSelecionado = null;

    // PESQUISAR MATERIAIS

    formPesquisa.addEventListener("submit", async (event) => {

        event.preventDefault();

        const termo = pesquisaMaterial.value.trim();

        if (!termo) return;

        resultadosPesquisa.replaceChildren();
        botaoExcluir.disabled = true;
        materialSelecionado = null;

        const carregando = document.createElement("p");
        carregando.textContent = "Buscando materiais...";
        resultadosPesquisa.appendChild(carregando);

        try {

            const resposta = await fetch(
                `/api/admin/catalogo/buscar?q=${encodeURIComponent(termo)}`,
                {
                    credentials: "include"
                }
            );

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem || "Erro ao pesquisar materiais."
                );
            }

            resultadosPesquisa.replaceChildren();

            if (dados.length === 0) {

                const mensagem = document.createElement("p");
                mensagem.textContent = "Nenhum material encontrado.";

                resultadosPesquisa.appendChild(mensagem);
                return;
            }

            dados.forEach(material => {

                const item = document.createElement("div");
                item.classList.add("resultado-item");

                const titulo = document.createElement("span");
                titulo.classList.add("resultado-titulo");
                titulo.textContent = material.titulo;

                const tipo = document.createElement("span");
                tipo.classList.add("resultado-tipo");

                tipo.textContent = material.tipo === "livro"
                    ? `Livro • ${material.autor}`
                    : `Volume ${material.numero} • ${material.livro_titulo}`;

                item.append(titulo, tipo);

                // SELECIONAR MATERIAL

                item.addEventListener("click", () => {

                    document.querySelectorAll(".resultado-item")
                        .forEach(elemento => {
                            elemento.classList.remove("selecionado");
                        });

                    item.classList.add("selecionado");

                    materialSelecionado = material;
                    botaoExcluir.disabled = false;

                });

                resultadosPesquisa.appendChild(item);

            });

        } catch (erro) {

            console.error(erro);

            resultadosPesquisa.replaceChildren();

            const mensagem = document.createElement("p");
            mensagem.textContent = erro.message;

            resultadosPesquisa.appendChild(mensagem);

        }

    });

    // EXCLUIR MATERIAL

    botaoExcluir.addEventListener("click", async () => {

        if (!materialSelecionado) return;

        const confirmado = confirm(
            `Tem certeza de que deseja excluir "${materialSelecionado.titulo}"?`
        );

        if (!confirmado) return;

        // A rota de exclusão será criada na próxima etapa.

        const ehLivro = materialSelecionado.tipo === "livro";

        const url = ehLivro
            ? `/api/admin/livros/${materialSelecionado.id}`
            : `/api/admin/volumes/${materialSelecionado.id}`;

        botaoExcluir.disabled = true;
        botaoExcluir.textContent = "Excluindo...";

        try {

            const resposta = await fetch(url, {
                method: "DELETE",
                credentials: "include"
            });

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem || "Não foi possível excluir o material."
                );
            }

            alert(dados.mensagem || "Material excluído com sucesso!");

            // Atualizar a listagem

            formPesquisa.dispatchEvent(
                new Event("submit", { cancelable: true })
            );

        } catch (erro) {

            console.error(erro);
            alert(erro.message);

        } finally {

            botaoExcluir.textContent = "Excluir";

        }

    });

});
