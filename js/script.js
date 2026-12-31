
const grupo = document.getElementById("grupo");
const nome = document.getElementById("nome");
const adm = document.getElementById("adm");
const formulario = document.getElementById("formLogin");

// Nomes disponíveis em cada grupo
const nomesPorGrupo = {

    "Grupo 1": [
        "Julya",
        "Pablo",
        "Yasmin",
        "Maria Eduarda",
        "Isabelly"
    ],

    "Grupo 2": [
        "Lucas",
        "Vitor",
        "Romario",
        "Emanuela"
    ],

    "Grupo 3": [
        "Emily",
        "Lavinia",
        "Maria Julia",
        "Jenifer"
    ],

    "Grupo 4": [
        "Emilly",
        "Arthur",
        "Isabele",
        "Ygor"
    ],

    "Grupo 5": ["Teste"]
};

// Controlar os campos quando ADM for selecionado
adm.addEventListener("change", function() {

    if (adm.checked) {

        grupo.disabled = true;
        nome.disabled = true;

        grupo.value = "";
        nome.innerHTML =
            '<option value="">Selecione o nome</option>';

    } else {

        grupo.disabled = false;
        nome.disabled = true;

    }

});

// Atualizar nomes quando o grupo mudar
grupo.addEventListener("change", function() {

    const grupoSelecionado = grupo.value;

    nome.innerHTML =
        '<option value="">Selecione o nome</option>';

    if (!grupoSelecionado) {
        nome.disabled = true;
        return;
    }

    nomesPorGrupo[grupoSelecionado].forEach(function(pessoa) {

        const opcao = document.createElement("option");

        opcao.value = pessoa;
        opcao.textContent = pessoa;

        nome.appendChild(opcao);

    });

    nome.disabled = false;

});

// Realizar login
formulario.addEventListener("submit", async function(event) {

    event.preventDefault();

    const dados = {

        adm: adm.checked,
        grupo: grupo.value,
        nome: nome.value,
        senha: document.getElementById("senha").value

    };

    try {

        const resposta = await fetch(
            "https://vira-pagina-backend.onrender.com/login",
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(dados)
            }
        );

        const resultado = await resposta.json();

        if (resposta.ok) {

            if (resultado.classe === "Adm") {

                window.location.href = "/html/adm.html";

            } else {

                window.location.href = "/html/pagInicial_user.html";

            }

        } else {

            document.getElementById("mensagem").textContent =
                resultado.mensagem;

        }

    } catch (erro) {

        console.error("Erro:", erro);

        document.getElementById("mensagem").textContent =
            "Erro ao conectar com o servidor.";

    }

});
