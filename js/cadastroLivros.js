// =============================================
// CADASTRO DE MATERIAIS
// =============================================

const formulario = document.getElementById("formCadastroLivro");
const botaoCadastrar = document.getElementById("btnCadastrar");

formulario.addEventListener("submit", async function(event) {

    event.preventDefault();

    const dados = new FormData(formulario);

    botaoCadastrar.disabled = true;
    botaoCadastrar.textContent = "Cadastrando...";

    try {

        const resposta = await fetch("/api/livros", {
            method: "POST",
            body: dados
        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            throw new Error(resultado.mensagem);
        }

        alert(resultado.mensagem);

        formulario.reset();

        // Atualizar a lista de materiais disponíveis
        await carregarMateriais();

    } catch (erro) {

        console.error("Erro ao cadastrar material:", erro);

        alert(erro.message || "Não foi possível conectar ao servidor.");

    } finally {

        botaoCadastrar.disabled = false;
        botaoCadastrar.textContent = "Cadastrar material";

    }

});


// =============================================
// CARREGAR MATERIAIS NO SELECT
// =============================================

const selectLivro = document.getElementById("livroVolume");

async function carregarMateriais() {

    try {

        const resposta = await fetch("/api/livros");

        if (!resposta.ok) {
            throw new Error("Não foi possível carregar os materiais.");
        }

        const materiais = await resposta.json();

        console.log("Materiais recebidos:", materiais);
        console.log("Elemento select:", selectLivro);

        selectLivro.innerHTML = `
            <option value="" disabled selected>
                Selecione um material
            </option>
        `;

        materiais.forEach(livro => {

            const opcao = document.createElement("option");

            opcao.value = livro.id;
            opcao.textContent = livro.titulo;

            selectLivro.appendChild(opcao);

        });

    } catch (erro) {

        console.error("Erro ao carregar materiais:", erro);

        alert("Não foi possível carregar a lista de materiais.");

    }

}


// Carregar materiais ao abrir a página
carregarMateriais();


// =============================================
// CADASTRO DE VOLUMES
// =============================================

const formularioVolume = document.getElementById("formCadastroVolume");
const botaoCadastrarVolume = document.getElementById("btnCadastrarVolume");

formularioVolume.addEventListener("submit", async function(event) {

    event.preventDefault();

    const livroId = selectLivro.value;

    if (!livroId) {
        alert("Selecione um material.");
        return;
    }

    const dados = new FormData(formularioVolume);

    botaoCadastrarVolume.disabled = true;
    botaoCadastrarVolume.textContent = "Cadastrando volume...";

    try {

        const resposta = await fetch(`/api/livros/${livroId}/volumes`, {
            method: "POST",
            body: dados
        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            throw new Error(resultado.mensagem);
        }

        alert(
            `${resultado.mensagem}\n\n` +
            `Quantidade de páginas: ${resultado.totalPaginas}`
        );

        formularioVolume.reset();

    } catch (erro) {

        console.error("Erro ao cadastrar volume:", erro);

        alert(erro.message || "Não foi possível cadastrar o volume.");

    } finally {

        botaoCadastrarVolume.disabled = false;
        botaoCadastrarVolume.textContent = "Cadastrar volume";

    }

});
