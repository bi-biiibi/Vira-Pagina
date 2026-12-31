require("dotenv").config({
    path: ".env.tidb"
});

const mysql = require("mysql2/promise");

async function criarBanco() {
    let conexao;

    try {
        conexao = await mysql.createConnection({
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT || 4000),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            ssl: {
                rejectUnauthorized: true
            }
        });

        await conexao.query(
            "CREATE DATABASE IF NOT EXISTS ViraPagina"
        );

        console.log("Banco ViraPagina criado com sucesso!");

    } catch (erro) {
        console.error("Erro:", erro.message);

    } finally {
        if (conexao) {
            await conexao.end();
        }
    }
}

criarBanco();