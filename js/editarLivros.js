document.addEventListener("DOMContentLoaded", () => {

    const formPesquisa = document.getElementById("formPesquisa");
    const pesquisaMaterial = document.getElementById("pesquisaMaterial");
    const resultadosPesquisa = document.getElementById("resultadosPesquisa");
    const botaoEditar = document.getElementById("botaoEditar");

    const painelPesquisa = document.getElementById("painelPesquisa");
    const painelFormulario = document.getElementById("painelFormulario");

    const formEdicao = document.getElementById("formEdicao");
    const botaoCancelar = document.getElementById("botaoCancelar");

    let materialSelecionado = null;
    let generosDisponiveis = [];

    // CARREGAR GÊNEROS
    async function carregarGeneros() {
        const resposta = await fetch("/api/admin/generos", {
            credentials: "include"
        });

        if (!resposta.ok) {
            throw new Error("Erro ao carregar gêneros.");
        }

        generosDisponiveis = await resposta.json();

        console.log("Gêneros carregados:", generosDisponiveis);
    }

    // PESQUISAR LIVROS E VOLUMES
    formPesquisa.addEventListener("submit", async (event) => {
        event.preventDefault();

        const termo = pesquisaMaterial.value.trim();

        if (!termo) return;

        resultadosPesquisa.replaceChildren();
        botaoEditar.disabled = true;
        materialSelecionado = null;

        const carregando = document.createElement("p");
        carregando.textContent = "Buscando materiais...";
        resultadosPesquisa.appendChild(carregando);

        try {
            const resposta = await fetch(
                `/api/admin/catalogo/buscar?q=${encodeURIComponent(termo)}`,
                { credentials: "include" }
            );

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(dados.mensagem || "Erro na pesquisa.");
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

                item.addEventListener("click", () => {

                    document.querySelectorAll(".resultado-item")
                        .forEach(elemento =>
                            elemento.classList.remove("selecionado")
                        );

                    item.classList.add("selecionado");

                    materialSelecionado = material;
                    botaoEditar.disabled = false;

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

    // ABRIR FORMULÁRIO
    botaoEditar.addEventListener("click", async () => {

        if (!materialSelecionado) return;

        try {
            await carregarGeneros();
            preencherFormulario(materialSelecionado);

            painelPesquisa.hidden = true;
            painelFormulario.hidden = false;

            window.scrollTo({ top: 0, behavior: "smooth" });

        } catch (erro) {
            alert("Não foi possível abrir a edição.");
            console.error(erro);
        }
    });

    // PREENCHER FORMULÁRIO
    function preencherFormulario(material) {

        const ehLivro = material.tipo === "livro";

        console.log("Material selecionado:", material);
        console.log("É livro?", ehLivro);
        console.log("Gêneros do livro:", material.generos);

        document.getElementById("tituloFormulario").textContent =
            ehLivro ? "Editar Livro" : "Editar Volume";

        document.getElementById("titulo").value =
            material.titulo || "";

        document.getElementById("campoAutor").hidden = !ehLivro;
        document.getElementById("campoCategoria").hidden = !ehLivro;
        document.getElementById("campoSinopse").hidden = !ehLivro;
        document.getElementById("campoGeneros").hidden = !ehLivro;
        document.getElementById("campoNumero").hidden = ehLivro;
        document.getElementById("campoPdf").hidden = ehLivro;

        document.getElementById("autor").value =
            material.autor || "";

        document.getElementById("categoria").value =
            material.categoria || "Livro";

        document.getElementById("sinopse").value =
            material.sinopse || "";

        document.getElementById("numero").value =
            material.numero ?? "";

        const preview = document.getElementById("previewCapa");

        preview.src = material.capa || "../img/user.png";

        preview.onerror = () => {
            preview.src = "../img/user.png";
        };

        document.getElementById("novaCapa").value = "";
        document.getElementById("novoPdf").value = "";

        const lista = document.getElementById("listaGeneros");
        lista.replaceChildren();

        if (ehLivro) {

            generosDisponiveis.forEach(genero => {

                const label = document.createElement("label");
                label.classList.add("genero");

                const input = document.createElement("input");
                input.type = "checkbox";
                input.name = "generos";
                input.value = genero.nome;

                input.checked = (material.generos || [])
                    .includes(genero.nome);

                const span = document.createElement("span");
                span.textContent = genero.nome;

                label.append(input, span);
                lista.appendChild(label);
            });
        }

    }

    // SALVAR ALTERAÇÕES
    formEdicao.addEventListener("submit", async (event) => {

        event.preventDefault();

        if (!materialSelecionado) return;

        const ehLivro = materialSelecionado.tipo === "livro";

        const formulario = new FormData();

        formulario.append("titulo", document.getElementById("titulo").value.trim());

        if (ehLivro) {

            formulario.append("autor", document.getElementById("autor").value.trim());
            formulario.append("categoria", document.getElementById("categoria").value);
            formulario.append("sinopse", document.getElementById("sinopse").value);

            document.querySelectorAll(
                '#listaGeneros input[name="generos"]:checked'
            ).forEach(input => {
                formulario.append("generos", input.value);
            });

        } else {

            formulario.append("numero", document.getElementById("numero").value);

        }

        const capa = document.getElementById("novaCapa").files[0];
        const pdf = document.getElementById("novoPdf").files[0];

        if (capa) formulario.append("capa", capa);
        if (pdf) formulario.append("pdf", pdf);

        const botaoSalvar = formEdicao.querySelector(
            'button[type="submit"]'
        );

        botaoSalvar.disabled = true;
        botaoSalvar.textContent = "Salvando...";

        try {

            const url = ehLivro
                ? `/api/admin/livros/${materialSelecionado.id}`
                : `/api/admin/volumes/${materialSelecionado.id}`;

            const resposta = await fetch(url, {
                method: "PUT",
                body: formulario,
                credentials: "include"
            });

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(dados.mensagem || "Erro ao salvar alterações.");
            }

            alert(dados.mensagem || "Alterações salvas com sucesso!");

            painelFormulario.hidden = true;
            painelPesquisa.hidden = false;

            formEdicao.reset();
            pesquisaMaterial.value = "";
            resultadosPesquisa.replaceChildren();

            const mensagem = document.createElement("p");
            mensagem.classList.add("mensagem-inicial");
            mensagem.textContent = "Pesquise outro material para editar.";

            resultadosPesquisa.appendChild(mensagem);

            materialSelecionado = null;
            botaoEditar.disabled = true;

        } catch (erro) {

            console.error(erro);
            alert(erro.message);

        } finally {

            botaoSalvar.disabled = false;
            botaoSalvar.textContent = "Salvar alterações";

        }
    });

    // CANCELAR E VOLTAR
    botaoCancelar.addEventListener("click", () => {

        painelFormulario.hidden = true;
        painelPesquisa.hidden = false;

        formEdicao.reset();

    });

});