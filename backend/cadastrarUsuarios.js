const bcrypt = require("bcryptjs");

// Lista de usuários
const usuarios = [
    {
        nome: "Julya",
        grupo: "Grupo 1",
        senha: "Julya@181",
        classe: "Usuario"
    },

    {
        nome: "Pablo",
        grupo: "Grupo 1",
        senha: "Pablo@791",
        classe: "Usuario"
    },

    {
        nome: "Yasmin",
        grupo: "Grupo 1",
        senha: "Yasmin@283",
        classe: "Usuario"
    },

    {
        nome: "Maria Eduarda",
        grupo: "Grupo 1",
        senha: "Madu@618",
        classe: "Usuario"
    },

    {
        nome: "Isabelly",
        grupo: "Grupo 1",
        senha: "Isabelly@437",
        classe: "Usuario"
    },

    //---------------------------------------------------------------------------------------

    {
        nome: "Lucas",
        grupo: "Grupo 2",
        senha: "Lucas@953",
        classe: "Usuario"
    },

    {
        nome: "Vitor",
        grupo: "Grupo 2",
        senha: "Vitor@884",
        classe: "Usuario"
    },

    {
        nome: "Romario",
        grupo: "Grupo 2",
        senha: "Romario@832",
        classe: "Usuario"
    },

    {
        nome: "Emanuela",
        grupo: "Grupo 2",
        senha: "Emanuela@814",
        classe: "Usuario"
    },

    //---------------------------------------------------------------------------------------

    {
        nome: "Emily",
        grupo: "Grupo 3",
        senha: "Emily@367",
        classe: "Usuario"
    },

    {
        nome: "Lavinia",
        grupo: "Grupo 3",
        senha: "Lavinia@264",
        classe: "Usuario"
    },

    {
        nome: "Maria Julia",
        grupo: "Grupo 3",
        senha: "Maju@836",
        classe: "Usuario"
    },

    {
        nome: "Jenifer",
        grupo: "Grupo 3",
        senha: "Jenifer@527",
        classe: "Usuario"
    },

    //---------------------------------------------------------------------------------------

    {
        nome: "Emilly",
        grupo: "Grupo 4",
        senha: "Emilly@984",
        classe: "Usuario"
    },

    {
        nome: "Arthur",
        grupo: "Grupo 4",
        senha: "Arthur@619",
        classe: "Usuario"
    },

    {
        nome: "Isabele",
        grupo: "Grupo 4",
        senha: "Isabele@988",
        classe: "Usuario"
    },

    {
        nome: "Ygor",
        grupo: "Grupo 4",
        senha: "Ygor@445",
        classe: "Usuario"
    },

    //---------------------------------------------------------------------------------------

    {
        nome: "Teste",
        grupo: "Grupo 5",
        senha: "teste",
        classe: "Usuario"
    }
];


// Cadastrar usuários no banco de dados
async function cadastrarUsuarios(db)
{
    for (const usuario of usuarios)
    {
        const senhaHash = await bcrypt.hash(usuario.senha, 10);

        await db.execute
        (
            `INSERT IGNORE INTO usuarios
            (nome, grupo, senha, classe)
            VALUES (?, ?, ?, ?)`,
            [
                usuario.nome,
                usuario.grupo,
                senhaHash,
                usuario.classe
            ]
        );

    }

    // Definir senha do administrador
    const senhaAdm = "Adms@DGM";
    const senhaHashAdm = await bcrypt.hash(senhaAdm, 10);

    const [resultado] = await db.execute
    (
        `UPDATE usuarios
        SET senha = ?
        WHERE nome = 'Adms'
        AND grupo IS NULL
        AND classe = 'Adm'`,
        [senhaHashAdm]
    );

    console.log("Administradores atualizados:", resultado.affectedRows);
}

module.exports = cadastrarUsuarios;