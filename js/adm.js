
document.addEventListener("DOMContentLoaded", () => {

    const botaoCatalogo =
        document.getElementById("botaoCatalogo");

    const botaoGrupos =
        document.getElementById("botaoGrupos");

    const menuCatalogo =
        document.getElementById("menuCatalogo");

    const menuGrupos =
        document.getElementById("menuGrupos");


    function alternarMenu(botao, menu, outroBotao, outroMenu) {

        const estavaAberto = menu.classList.contains("aberto");

        // Fecha os outros menus
        outroMenu.classList.remove("aberto");
        outroBotao.setAttribute("aria-expanded", "false");

        // Alterna o menu clicado
        menu.classList.toggle("aberto", !estavaAberto);

        botao.setAttribute(
            "aria-expanded",
            String(!estavaAberto)
        );

    }


    botaoCatalogo.addEventListener("click", () => {

        alternarMenu(
            botaoCatalogo,
            menuCatalogo,
            botaoGrupos,
            menuGrupos
        );

    });


    botaoGrupos.addEventListener("click", () => {

        alternarMenu(
            botaoGrupos,
            menuGrupos,
            botaoCatalogo,
            menuCatalogo
        );

    });

});
