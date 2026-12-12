
const express = require("express");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const cadastrarUsuarios = require("./cadastrarUsuarios");

const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, ".env")
});

const app = express();
const PORTA = 3000;

// Configurações
app.use(cors());
app.use(express.json());

// Conexão com o banco de dados
const db = mysql.createPool({
    host: "localhost",
    port: 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: "ViraPagina",

    // Permite recuperar a chave pública do MySQL
    allowPublicKeyRetrieval: true
});

// Testar conexão com MySQL
async function testarConexao() {
    try {
        const conexao = await db.getConnection();

        console.log("Conectado ao MySQL!");

        conexao.release();

    } catch (erro) {
        console.error("Erro ao conectar ao MySQL:", erro.message);
    }
}

// Rota de login

app.post("/login", async (req, res) => {

    const { grupo, nome, senha, adm } = req.body;

    try {

        // Verificar se a senha foi preenchida
        if (!senha) {
            return res.status(400).json({
                mensagem: "Digite sua senha."
            });
        }

        // LOGIN DE ADMINISTRADOR
        if (adm === true) {

            const [administradores] = await db.execute(
                `SELECT id, senha, classe
                 FROM usuarios
                 WHERE classe = 'Adm'`
            );

            for (const administrador of administradores) {

                const senhaCorreta = await bcrypt.compare(
                    senha,
                    administrador.senha
                );

                if (senhaCorreta) {
                    return res.status(200).json({
                        mensagem: "Login realizado!",
                        classe: "Adm"
                    });
                }
            }

            return res.status(401).json({
                mensagem: "Senha de administrador incorreta."
            });
        }

        // LOGIN DE USUÁRIO NORMAL
        if (!grupo || !nome) {
            return res.status(400).json({
                mensagem: "Selecione seu grupo e seu nome."
            });
        }

        const [usuarios] = await db.execute(
            `SELECT id, nome, grupo, senha, classe
             FROM usuarios
             WHERE nome = ? AND grupo = ?`,
            [nome, grupo]
        );

        if (usuarios.length === 0) {
            return res.status(401).json({
                mensagem: "Nome ou grupo incorreto."
            });
        }

        const usuario = usuarios[0];

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.senha
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: "Senha incorreta."
            });
        }

        return res.status(200).json({
            mensagem: "Login realizado com sucesso!",
            classe: usuario.classe
        });

    } catch (erro) {

        console.error("Erro no login:", erro);

        return res.status(500).json({
            mensagem: "Erro interno no servidor."
        });

    }

});


// Iniciar servidor
async function iniciarServidor() {

    try {

        // Testar conexão
        const conexao = await db.getConnection();

        console.log("Conectado ao MySQL!");

        conexao.release();

        // Cadastrar usuários iniciais
        await cadastrarUsuarios(db);

        // Iniciar servidor
        app.listen(PORTA, () => {
            console.log(
                `Servidor funcionando em http://localhost:${PORTA}`
            );
        });

    } catch (erro) {

        console.error("Erro ao iniciar servidor:", erro.message);

    }

}

iniciarServidor();