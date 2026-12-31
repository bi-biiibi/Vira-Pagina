require("dotenv").config({
    path: require("path").join(__dirname, ".env.tidb")
});

const express = require("express");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const session = require("express-session");
const cadastrarUsuarios = require("./cadastrarUsuarios");
const path = require("path");
const multer = require("multer");
const fs = require("fs");
const pdfParse = require("pdf-parse");

const app = express();
const PORTA = process.env.PORT || 3000;

const pastaCapas = path.join(__dirname, "uploads", "capas");
const pastaPDFs = path.join(__dirname, "uploads", "pdfs");
const pastaFotosPerfil = path.join(__dirname, "uploads", "fotos-perfil");

// Criar as pastas caso ainda não existam
fs.mkdirSync(pastaCapas, { recursive: true });
fs.mkdirSync(pastaPDFs, { recursive: true });
fs.mkdirSync(pastaFotosPerfil, { recursive: true });

const armazenamento = multer.diskStorage
({
    destination: function (req, file, callback)
    {
        if (file.fieldname === "capa")
        {
            callback(null, pastaCapas);
        }

        else if (file.fieldname === "fotoPerfil")
        {
            callback(null, pastaFotosPerfil);
        }

        else if (file.fieldname === "pdf")
        {
            callback(null, pastaPDFs);
        }

        else
        {
            callback(new Error("Campo de arquivo inválido."));
        }
    },

    filename: function (req, file, callback)
    {
        const extensao = path.extname(file.originalname).toLowerCase();
        const nomeArquivo = `${Date.now()}-${require("crypto").randomUUID()}${extensao}`;

        callback(null, nomeArquivo);
    }
});

function validarArquivo(req, file, callback)
{
    const extensao = path.extname(file.originalname).toLowerCase();

    if (file.fieldname === "capa")
    {
        const extensoesPermitidas = [".jpg", ".jpeg", ".png", ".webp"];

        if (!extensoesPermitidas.includes(extensao))
        {
            return callback(new Error("Formato de capa não permitido."));
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
        {
            return callback(new Error("Arquivo de capa inválido."));
        }

    }
    
    else if (file.fieldname === "pdf")
    {
        if (extensao !== ".pdf" || file.mimetype !== "application/pdf")
        {
            return callback(new Error("Envie somente arquivos PDF."));
        }

    }

    else if (file.fieldname === "fotoPerfil")
    {
        const extensoesPermitidas = [".jpg", ".jpeg", ".png", ".webp"];

        if (!extensoesPermitidas.includes(extensao))
        {
            return callback(new Error("Formato de foto não permitido."));
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
        {
            return callback(new Error("Arquivo de foto inválido."));
        }
    }
    
    else
    {
        return callback(new Error("Campo de arquivo inválido."));
    }

    callback(null, true);
}

const upload = multer
({
    storage: armazenamento,
    fileFilter: validarArquivo,

    limits:
    {
        files: 2,
        fileSize: 800 * 1024 * 1024
    }
});

const uploadFotoPerfil = multer({
    storage: armazenamento,
    fileFilter: validarArquivo,
    limits: {
        files: 1,
        fileSize: 5 * 1024 * 1024
    }
});

app.set("trust proxy", 1);

// Disponibilizar somente os arquivos necessários ao frontend
app.use("/css", express.static(path.join(__dirname, "../css")));
app.use("/js", express.static(path.join(__dirname, "../js")));
app.use("/img", express.static(path.join(__dirname, "../img")));
app.use("/fontes", express.static(path.join(__dirname, "../fontes")));
app.use("/capas", express.static(pastaCapas));
app.use("/fotos-perfil", express.static(pastaFotosPerfil));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Configurações
app.use(cors({
    origin: "https://vira-pagina.onrender.com",
    credentials: true
}));

app.use(express.json());

// Conexão com o banco de dados
const db = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 4000),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: "ViraPagina",
    ssl: {
        rejectUnauthorized: true
    },
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Testar conexão com MySQL
async function testarConexao()
{
    try
    {
        console.log("3 - Solicitando conexão com o MySQL.");
        conexao = await db.getConnection();

        console.log("4 - Conexão com MySQL obtida.");
        await conexao.beginTransaction();

        console.log("5 - Transação iniciada.");

        console.log("Conectado ao MySQL!");
        conexao.release();

    }
    
    catch (erro)
    {
        console.error("Erro ao conectar ao MySQL:", erro.message);
    }
}

app.use(session
({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 1000 * 60 * 60 * 2
    }
}));

function iniciarSessao(req, usuario)
{
    return new Promise((resolve, reject) =>
    {
        req.session.regenerate((erro) =>
        {
            if (erro)
            {
                return reject(erro);
            }

            req.session.usuario =
            {
                id: usuario.id,
                nome: usuario.nome,
                grupo: usuario.grupo,
                classe: usuario.classe
            };

            req.session.save((erro) =>
            {
                if (erro)
                {
                    return reject(erro);
                }

                resolve();
            });
        });

    });
}

function somenteAdm(req, res, next)
{
    if (!req.session.usuario)
    {
        return res.redirect("/html/index.html");
    }

    if (req.session.usuario.classe !== "Adm")
    {
        return res.status(403).send
        (
            "Acesso permitido somente para administradores."
        );
    }

    next();
}

function somenteAdmAPI(req, res, next)
{
    if (!req.session.usuario)
    {
        return res.status(401).json
        ({
            mensagem: "Você precisa fazer login."
        });
    }

    if (req.session.usuario.classe !== "Adm")
    {
        return res.status(403).json
        ({
            mensagem: "Acesso permitido somente para administradores."
        });
    }

    next();
}

function usuarioAutenticado(req, res, next)
{
    if (!req.session.usuario)
    {
        return res.redirect("/html/index.html");
    }

    next();
}


app.get("/api/livros", usuarioAutenticado, async (req, res) =>
{
    try
    {
        const [livros] = await db.query
        (
            `SELECT
                l.id,
                l.titulo,
                l.autor,
                l.categoria,
                l.sinopse,
                l.capa,
                l.arquivo_pdf,
                l.link_pdf,
                GROUP_CONCAT(g.nome SEPARATOR '|||') AS generos
            FROM livros l
            LEFT JOIN livro_generos lg ON l.id = lg.livro_id
            LEFT JOIN generos g ON lg.genero_id = g.id
            GROUP BY
                l.id,
                l.titulo,
                l.autor,
                l.categoria,
                l.sinopse,
                l.capa,
                l.arquivo_pdf,
                l.link_pdf
            ORDER BY l.titulo ASC`
        );

        const materiais = livros.map(livro =>
        ({
            ...livro,

            capa: livro.capa
                ? `/capas/${path.basename(livro.capa)}`
                : null,

            generos: livro.generos
                ? livro.generos.split("|||")
                : []
        }));

        return res.json(materiais);
    }
    
    catch (erro)
    {
        console.error("Erro ao buscar materiais:", erro);

        return res.status(500).json
        ({
            mensagem: "Não foi possível carregar os materiais."
        });
    }
});


// Buscar detalhes de um material, seus volumes e o progresso do usuário
app.get("/api/livros/:id/detalhes", usuarioAutenticado, async (req, res) => {

    try {

        const livroId = Number(req.params.id);
        const usuarioId = req.session.usuario.id;

        if (!Number.isInteger(livroId) || livroId <= 0) {
            return res.status(400).json({
                mensagem: "ID do material inválido."
            });
        }

        // Buscar informações do material e seus gêneros
        const [livros] = await db.execute(
            `SELECT
                l.id,
                l.titulo,
                l.autor,
                l.categoria,
                l.sinopse,
                l.capa,
                GROUP_CONCAT(g.nome SEPARATOR '|||') AS generos
            FROM livros l
            LEFT JOIN livro_generos lg ON l.id = lg.livro_id
            LEFT JOIN generos g ON lg.genero_id = g.id
            WHERE l.id = ?
            GROUP BY
                l.id, l.titulo, l.autor,
                l.categoria, l.sinopse, l.capa`,
            [livroId]
        );

        if (livros.length === 0) {
            return res.status(404).json({
                mensagem: "Material não encontrado."
            });
        }

        const livro = livros[0];

        // Buscar volumes e progresso individual do usuário
        const [volumes] = await db.execute(
            `SELECT
                v.id,
                v.numero,
                v.titulo,
                v.capa,
                v.total_paginas,
                COALESCE(p.ultima_pagina, 0) AS ultima_pagina
            FROM volumes v
            LEFT JOIN progresso_leitura p
                ON p.volume_id = v.id
                AND p.usuario_id = ?
            WHERE v.livro_id = ?
            ORDER BY v.numero ASC`,
            [usuarioId, livroId]
        );

        // Preparar os dados dos volumes
        const volumesFormatados = volumes.map(volume => {

            const totalPaginas = Number(volume.total_paginas);
            const paginasLidas = Math.min(
                Number(volume.ultima_pagina),
                totalPaginas
            );

            const porcentagem = totalPaginas > 0
                ? (paginasLidas / totalPaginas) * 100
                : 0;

            return {
                ...volume,
                total_paginas: totalPaginas,
                ultima_pagina: paginasLidas,
                porcentagem: Number(porcentagem.toFixed(2)),
                finalizado: totalPaginas > 0 && paginasLidas >= totalPaginas,
                capa: volume.capa
                    ? `/capas/${path.basename(volume.capa)}`
                    : null
            };

        });

        // Calcular progresso geral do material
        const totalPaginas = volumesFormatados.reduce(
            (total, volume) => total + volume.total_paginas,
            0
        );

        const paginasLidas = volumesFormatados.reduce(
            (total, volume) => total + volume.ultima_pagina,
            0
        );

        const porcentagemGeral = totalPaginas > 0
            ? Number(((paginasLidas / totalPaginas) * 100).toFixed(2))
            : 0;

        const volumesFinalizados = volumesFormatados.filter(
            volume => volume.finalizado
        ).length;

        return res.json({

            material: {
                ...livro,
                capa: livro.capa
                    ? `/capas/${path.basename(livro.capa)}`
                    : null,
                generos: livro.generos
                    ? livro.generos.split("|||")
                    : []
            },

            volumes: volumesFormatados,

            progresso: {
                total_paginas: totalPaginas,
                paginas_lidas: paginasLidas,
                porcentagem: porcentagemGeral,
                volumes_finalizados: volumesFinalizados,
                total_volumes: volumesFormatados.length,
                leitura_iniciada: paginasLidas > 0
            }

        });

    } catch (erro) {

        console.error("Erro ao buscar detalhes do material:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível carregar os detalhes do material."
        });

    }

});


app.get("/api/usuario", async (req, res) => {

    try {

        if (!req.session.usuario) {
            return res.status(401).json({
                mensagem: "Usuário não autenticado."
            });
        }

        const usuarioId = req.session.usuario.id;

        const [usuarios] = await db.query(
            `SELECT nome, classe, foto_perfil
             FROM usuarios
             WHERE id = ?`,
            [usuarioId]
        );

        if (usuarios.length === 0) {
            return res.status(404).json({
                mensagem: "Usuário não encontrado."
            });
        }

        return res.json({
            nome: usuarios[0].nome,
            classe: usuarios[0].classe,
            foto_perfil: usuarios[0].foto_perfil
                ? usuarios[0].foto_perfil.replace(/^(\.\.\/)+/, "").replace(/^html\//, "/")
                : null
        });

    } catch (erro) {

        console.error("Erro ao carregar usuário:", erro);

        return res.status(500).json({
            mensagem: "Erro ao carregar informações do usuário."
        });

    }

});


app.get("/api/volumes/:id/pdf", usuarioAutenticado, async (req, res) =>
{
    try
    {
        const volumeId = Number(req.params.id);

        if (!Number.isInteger(volumeId) || volumeId <= 0)
        {
            return res.status(400).json({
                mensagem: "Volume inválido."
            });
        }

        const [volumes] = await db.execute(
            "SELECT arquivo_pdf FROM volumes WHERE id = ?",
            [volumeId]
        );

        if (volumes.length === 0 || !volumes[0].arquivo_pdf)
        {
            return res.status(404).json({
                mensagem: "PDF não encontrado."
            });
        }

        const nomeArquivo = path.basename(volumes[0].arquivo_pdf);
        const caminhoPDF = path.join(pastaPDFs, nomeArquivo);

        if (!fs.existsSync(caminhoPDF))
        {
            return res.status(404).json({
                mensagem: "Arquivo PDF não encontrado no servidor."
            });
        }

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", "inline");

        return res.sendFile(caminhoPDF);
    }

    catch (erro)
    {
        console.error("Erro ao abrir PDF:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível abrir o PDF."
        });
    }
});




app.put("/api/volumes/:id/progresso", usuarioAutenticado, async (req, res) => {

    let conexao;

    try {

        const volumeId = Number(req.params.id);
        const ultimaPagina = Number(req.body.ultima_pagina);
        const registrarAbertura = req.body.registrar_abertura === true;
        const historicoId = Number(req.body.historico_id) || null;
        const usuarioId = req.session.usuario.id;

        if (
            !Number.isInteger(volumeId) ||
            volumeId <= 0 ||
            !Number.isInteger(ultimaPagina) ||
            ultimaPagina < 1
        ) {
            return res.status(400).json({
                mensagem: "Dados de progresso inválidos."
            });
        }

        conexao = await db.getConnection();
        await conexao.beginTransaction();

        // BUSCAR O VOLUME
        const [volumes] = await conexao.execute(
            `SELECT livro_id, total_paginas
             FROM volumes
             WHERE id = ?`,
            [volumeId]
        );

        if (volumes.length === 0) {

            await conexao.rollback();

            return res.status(404).json({
                mensagem: "Volume não encontrado."
            });
        }

        const livroId = volumes[0].livro_id;
        const totalPaginas = Number(volumes[0].total_paginas);

        const paginaInformada = Math.min(
            ultimaPagina,
            totalPaginas
        );

        // BUSCAR O PROGRESSO ANTERIOR
        const [progressoAnterior] = await conexao.execute(
            `SELECT ultima_pagina
             FROM progresso_leitura
             WHERE usuario_id = ?
               AND volume_id = ?`,
            [usuarioId, volumeId]
        );

        const paginaAnterior = progressoAnterior.length > 0
            ? Number(progressoAnterior[0].ultima_pagina)
            : 0;

        // MANTER O PROGRESSO GERAL ACUMULADO
        const paginaSalva = Math.max(
            paginaAnterior,
            paginaInformada
        );

        await conexao.execute(
            `INSERT INTO progresso_leitura
             (usuario_id, volume_id, ultima_pagina)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE
             ultima_pagina = GREATEST(ultima_pagina, VALUES(ultima_pagina))`,
            [usuarioId, volumeId, paginaSalva]
        );

        let novoHistoricoId = historicoId;

        // CRIAR UMA NOVA SESSÃO QUANDO O VOLUME FOR ABERTO
        if (registrarAbertura) {

            const tipo = progressoAnterior.length === 0
                ? "inicio"
                : "retomada";

            const porcentagem = totalPaginas > 0
                ? Math.min(100, (paginaSalva / totalPaginas) * 100)
                : 0;

            const [resultadoHistorico] = await conexao.execute(
                `INSERT INTO historico_leitura
                 (
                    usuario_id,
                    livro_id,
                    volume_id,
                    tipo,
                    pagina_inicial,
                    pagina_final,
                    paginas_lidas,
                    total_paginas,
                    porcentagem
                 )
                 VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
                [
                    usuarioId,
                    livroId,
                    volumeId,
                    tipo,
                    paginaSalva,
                    paginaSalva,
                    totalPaginas,
                    porcentagem
                ]
            );

            novoHistoricoId = resultadoHistorico.insertId;

        }

        // ATUALIZAR SOMENTE A SESSÃO ATUAL
        else if (historicoId) {

            const [sessoes] = await conexao.execute(
                `SELECT pagina_inicial, pagina_final
                 FROM historico_leitura
                 WHERE id = ?
                   AND usuario_id = ?
                   AND volume_id = ?`,
                [historicoId, usuarioId, volumeId]
            );

            if (sessoes.length > 0) {

                const paginaInicial = Number(sessoes[0].pagina_inicial);

                const paginaFinal = Math.max(
                    Number(sessoes[0].pagina_final) || paginaInicial,
                    paginaSalva
                );

                // Conta somente o avanço feito nesta sessão.
                const paginasLidas = Math.max(
                    0,
                    paginaFinal - paginaInicial
                );

                const porcentagem = totalPaginas > 0
                    ? Math.min(100, (paginaFinal / totalPaginas) * 100)
                    : 0;

                await conexao.execute(
                    `UPDATE historico_leitura
                     SET pagina_final = ?,
                         paginas_lidas = ?,
                         total_paginas = ?,
                         porcentagem = ?
                     WHERE id = ?
                       AND usuario_id = ?
                       AND volume_id = ?`,
                    [
                        paginaFinal,
                        paginasLidas,
                        totalPaginas,
                        porcentagem,
                        historicoId,
                        usuarioId,
                        volumeId
                    ]
                );

            }

        }

        // REGISTRAR A CONCLUSÃO DO VOLUME UMA ÚNICA VEZ
        if (
            totalPaginas > 0 &&
            paginaSalva >= totalPaginas
        ) {

            await conexao.execute(
                `INSERT INTO historico_leitura
                 (usuario_id, livro_id, volume_id, tipo)
                 SELECT ?, ?, ?, 'conclusao'
                 WHERE NOT EXISTS (
                     SELECT 1
                     FROM historico_leitura
                     WHERE usuario_id = ?
                       AND volume_id = ?
                       AND tipo = 'conclusao'
                 )`,
                [
                    usuarioId,
                    livroId,
                    volumeId,
                    usuarioId,
                    volumeId
                ]
            );

        }

        await conexao.commit();

        return res.json({
            mensagem: "Progresso salvo!",
            ultima_pagina: paginaSalva,
            historico_id: novoHistoricoId
        });

    } catch (erro) {

        if (conexao) {
            await conexao.rollback();
        }

        console.error("Erro ao salvar progresso:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível salvar o progresso."
        });

    } finally {

        if (conexao) {
            conexao.release();
        }

    }

});



// Listar favoritos do usuário
app.get("/api/favoritos", usuarioAutenticado, async (req, res) =>
{
    try
    {
        const usuarioId = req.session.usuario.id;

        const [favoritos] = await db.execute(
            `SELECT
                l.id,
                l.titulo,
                l.autor,
                l.capa,
                f.criado_em

             FROM favoritos f

             INNER JOIN livros l
                ON l.id = f.livro_id

             WHERE f.usuario_id = ?

             ORDER BY f.criado_em DESC`,
            [usuarioId]
        );

        return res.json(favoritos.map(livro => ({
            ...livro,
            capa: livro.capa
                ? `/capas/${path.basename(livro.capa)}`
                : null
        })));
    }
    catch (erro)
    {
        console.error("Erro ao buscar favoritos:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível buscar os favoritos."
        });
    }
});


// Verificar se um livro está favoritado
app.get("/api/livros/:id/favorito", usuarioAutenticado, async (req, res) =>
{
    try
    {
        const livroId = Number(req.params.id);
        const usuarioId = req.session.usuario.id;

        if (!Number.isInteger(livroId) || livroId <= 0)
        {
            return res.status(400).json({
                mensagem: "Livro inválido."
            });
        }

        const [favoritos] = await db.execute(
            `SELECT id
             FROM favoritos
             WHERE usuario_id = ?
               AND livro_id = ?`,
            [usuarioId, livroId]
        );

        return res.json({
            favorito: favoritos.length > 0
        });
    }
    catch (erro)
    {
        console.error("Erro ao verificar favorito:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível verificar o favorito."
        });
    }
});


// Adicionar aos favoritos
app.post("/api/livros/:id/favorito", usuarioAutenticado, async (req, res) =>
{
    let conexao;

    try
    {
        const livroId = Number(req.params.id);
        const usuarioId = req.session.usuario.id;

        if (!Number.isInteger(livroId) || livroId <= 0)
        {
            return res.status(400).json({
                mensagem: "Livro inválido."
            });
        }

        conexao = await db.getConnection();
        await conexao.beginTransaction();

        const [livros] = await conexao.execute(
            "SELECT id FROM livros WHERE id = ?",
            [livroId]
        );

        if (livros.length === 0)
        {
            await conexao.rollback();

            return res.status(404).json({
                mensagem: "Livro não encontrado."
            });
        }

        const [resultado] = await conexao.execute(
            `INSERT IGNORE INTO favoritos
             (usuario_id, livro_id)
             VALUES (?, ?)`,
            [usuarioId, livroId]
        );

        if (resultado.affectedRows > 0)
        {
            await conexao.execute(
                `INSERT INTO historico_leitura
                 (usuario_id, livro_id, tipo)
                 VALUES (?, ?, 'favorito')`,
                [usuarioId, livroId]
            );
        }

        await conexao.commit();

        return res.json({
            mensagem: resultado.affectedRows > 0
                ? "Livro adicionado aos favoritos!"
                : "Este livro já está nos favoritos.",
            favorito: true
        });
    }
    catch (erro)
    {
        if (conexao) await conexao.rollback();

        console.error("Erro ao adicionar favorito:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível adicionar aos favoritos."
        });
    }
    finally
    {
        if (conexao) conexao.release();
    }
});


// Remover dos favoritos
app.delete("/api/livros/:id/favorito", usuarioAutenticado, async (req, res) =>
{
    let conexao;

    try
    {
        const livroId = Number(req.params.id);
        const usuarioId = req.session.usuario.id;

        if (!Number.isInteger(livroId) || livroId <= 0)
        {
            return res.status(400).json({
                mensagem: "Livro inválido."
            });
        }

        conexao = await db.getConnection();
        await conexao.beginTransaction();

        const [resultado] = await conexao.execute(
            `DELETE FROM favoritos
             WHERE usuario_id = ?
               AND livro_id = ?`,
            [usuarioId, livroId]
        );

        if (resultado.affectedRows > 0)
        {
            await conexao.execute(
                `INSERT INTO historico_leitura
                 (usuario_id, livro_id, tipo)
                 VALUES (?, ?, 'desfavorito')`,
                [usuarioId, livroId]
            );
        }

        await conexao.commit();

        return res.json({
            mensagem: resultado.affectedRows > 0
                ? "Livro removido dos favoritos!"
                : "Este livro não estava nos favoritos.",
            favorito: false
        });
    }
    catch (erro)
    {
        if (conexao) await conexao.rollback();

        console.error("Erro ao remover favorito:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível remover dos favoritos."
        });
    }
    finally
    {
        if (conexao) conexao.release();
    }
});

// VERIFICAR SE UM LIVRO ESTÁ EM LER MAIS TARDE
app.get("/api/livros/:id/ler-mais-tarde", usuarioAutenticado, async (req, res) =>
{
    try
    {
        const livroId = Number(req.params.id);
        const usuarioId = req.session.usuario.id;

        if (!Number.isInteger(livroId) || livroId <= 0)
        {
            return res.status(400).json({
                mensagem: "Livro inválido."
            });
        }

        const [livros] = await db.execute(
            `SELECT id
             FROM ler_mais_tarde
             WHERE usuario_id = ?
               AND livro_id = ?`,
            [usuarioId, livroId]
        );

        return res.json({
            lerMaisTarde: livros.length > 0
        });
    }
    catch (erro)
    {
        console.error("Erro ao verificar lista Ler mais tarde:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível verificar a lista."
        });
    }
});


// ADICIONAR À LISTA LER MAIS TARDE

app.post("/api/livros/:id/ler-mais-tarde", usuarioAutenticado, async (req, res) =>
{
    let conexao;

    try
    {
        const livroId = Number(req.params.id);
        const usuarioId = req.session.usuario.id;

        if (!Number.isInteger(livroId) || livroId <= 0)
        {
            return res.status(400).json({
                mensagem: "Livro inválido."
            });
        }

        conexao = await db.getConnection();
        await conexao.beginTransaction();

        const [livros] = await conexao.execute(
            "SELECT id FROM livros WHERE id = ?",
            [livroId]
        );

        if (livros.length === 0)
        {
            await conexao.rollback();

            return res.status(404).json({
                mensagem: "Livro não encontrado."
            });
        }

        // Adicionar à lista
        const [resultado] = await conexao.execute(
            `INSERT IGNORE INTO ler_mais_tarde
             (usuario_id, livro_id)
             VALUES (?, ?)`,
            [usuarioId, livroId]
        );

        // Registrar histórico somente se foi adicionado agora
        if (resultado.affectedRows > 0)
        {
            await conexao.execute(
                `INSERT INTO historico_leitura
                 (usuario_id, livro_id, tipo)
                 VALUES (?, ?, 'ler_mais_tarde')`,
                [usuarioId, livroId]
            );
        }

        await conexao.commit();

        return res.json({
            mensagem: "Livro adicionado à lista Ler mais tarde!",
            lerMaisTarde: true
        });
    }
    catch (erro)
    {
        if (conexao) await conexao.rollback();

        console.error("Erro ao adicionar à lista:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível adicionar à lista."
        });
    }
    finally
    {
        if (conexao) conexao.release();
    }
});



// REMOVER DA LISTA LER MAIS TARDE

app.delete("/api/livros/:id/ler-mais-tarde", usuarioAutenticado, async (req, res) =>
{
    let conexao;

    try
    {
        const livroId = Number(req.params.id);
        const usuarioId = req.session.usuario.id;

        if (!Number.isInteger(livroId) || livroId <= 0)
        {
            return res.status(400).json({
                mensagem: "Livro inválido."
            });
        }

        conexao = await db.getConnection();
        await conexao.beginTransaction();

        const [resultado] = await conexao.execute(
            `DELETE FROM ler_mais_tarde
             WHERE usuario_id = ?
               AND livro_id = ?`,
            [usuarioId, livroId]
        );

        // Registrar somente se o livro foi realmente removido
        if (resultado.affectedRows > 0)
        {
            await conexao.execute(
                `INSERT INTO historico_leitura
                 (usuario_id, livro_id, tipo)
                 VALUES (?, ?, 'remover_ler_mais_tarde')`,
                [usuarioId, livroId]
            );
        }

        await conexao.commit();

        return res.json({
            mensagem: "Livro removido da lista Ler mais tarde!",
            lerMaisTarde: false
        });
    }
    catch (erro)
    {
        if (conexao) await conexao.rollback();

        console.error("Erro ao remover da lista:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível remover da lista."
        });
    }
    finally
    {
        if (conexao) conexao.release();
    }
});



function removerArquivosEnviados(req) 
{
    const arquivos = [
        ...Object.values(req.files || {}).flat(),
        ...(req.file ? [req.file] : [])
    ];

    return Promise.all(
        arquivos.map(arquivo =>
            fs.promises.unlink(arquivo.path).catch(() => {})
        )
    );
}

// ==============================================
// EDIÇÃO DO CATÁLOGO
// ==============================================

// Remover arquivo antigo com segurança
async function removerArquivoAntigo(caminho) {

    if (!caminho) return;

    const arquivo = path.resolve(__dirname, caminho);
    const pastaUploads = path.resolve(__dirname, "uploads");

    if (!arquivo.startsWith(pastaUploads + path.sep)) {
        return;
    }

    await fs.promises.unlink(arquivo).catch(() => {});
}

async function removerArquivoCatalogo(caminho, pasta) {

    if (!caminho) return;

    const nomeArquivo = path.basename(caminho);
    const caminhoCompleto = path.join(pasta, nomeArquivo);

    await fs.promises.unlink(caminhoCompleto).catch(erro => {
        if (erro.code !== "ENOENT") {
            console.error("Erro ao remover arquivo:", erro);
        }
    });
}

app.delete("/api/admin/volumes/:id", somenteAdmAPI, async (req, res) => {

    let conexao;

    try {

        const volumeId = Number(req.params.id);

        if (!Number.isInteger(volumeId) || volumeId <= 0) {
            return res.status(400).json({
                mensagem: "Volume inválido."
            });
        }

        conexao = await db.getConnection();
        await conexao.beginTransaction();

        const [volumes] = await conexao.execute(
            `SELECT id, capa, arquivo_pdf
             FROM volumes
             WHERE id = ?`,
            [volumeId]
        );

        if (volumes.length === 0) {
            await conexao.rollback();

            return res.status(404).json({
                mensagem: "Volume não encontrado."
            });
        }

        const volume = volumes[0];

        // Remover progresso de leitura
        await conexao.execute(
            `DELETE FROM progresso_leitura
             WHERE volume_id = ?`,
            [volumeId]
        );

        // Remover histórico relacionado ao volume
        await conexao.execute(
            `DELETE FROM historico_leitura
             WHERE volume_id = ?`,
            [volumeId]
        );

        // Remover volume
        await conexao.execute(
            `DELETE FROM volumes
             WHERE id = ?`,
            [volumeId]
        );

        await conexao.commit();

        // Remover arquivos físicos
        await removerArquivoCatalogo(volume.capa, pastaCapas);
        await removerArquivoCatalogo(volume.arquivo_pdf, pastaPDFs);

        return res.json({
            mensagem: "Volume excluído com sucesso!"
        });

    } catch (erro) {

        if (conexao) await conexao.rollback();

        console.error("Erro ao excluir volume:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível excluir o volume."
        });

    } finally {

        if (conexao) conexao.release();

    }

});

app.delete("/api/admin/livros/:id", somenteAdmAPI, async (req, res) => {

    let conexao;

    try {

        const livroId = Number(req.params.id);

        if (!Number.isInteger(livroId) || livroId <= 0) {
            return res.status(400).json({
                mensagem: "Livro inválido."
            });
        }

        conexao = await db.getConnection();
        await conexao.beginTransaction();

        // Buscar livro
        const [livros] = await conexao.execute(
            `SELECT id, capa
             FROM livros
             WHERE id = ?`,
            [livroId]
        );

        if (livros.length === 0) {
            await conexao.rollback();

            return res.status(404).json({
                mensagem: "Livro não encontrado."
            });
        }

        const livro = livros[0];

        // Buscar volumes e seus arquivos
        const [volumes] = await conexao.execute(
            `SELECT id, capa, arquivo_pdf
             FROM volumes
             WHERE livro_id = ?`,
            [livroId]
        );

        const idsVolumes = volumes.map(volume => volume.id);

        // Excluir progresso dos volumes
        if (idsVolumes.length > 0) {

            const marcadores = idsVolumes.map(() => "?").join(",");

            await conexao.execute(
                `DELETE FROM progresso_leitura
                 WHERE volume_id IN (${marcadores})`,
                idsVolumes
            );

        }

        // Excluir histórico do livro e dos volumes
        await conexao.execute(
            `DELETE FROM historico_leitura
             WHERE livro_id = ?`,
            [livroId]
        );

        if (idsVolumes.length > 0) {

            const marcadores = idsVolumes.map(() => "?").join(",");

            await conexao.execute(
                `DELETE FROM historico_leitura
                 WHERE volume_id IN (${marcadores})`,
                idsVolumes
            );

        }

        // Excluir favoritos
        await conexao.execute(
            `DELETE FROM favoritos
             WHERE livro_id = ?`,
            [livroId]
        );

        // Excluir lista "Ler mais tarde"
        await conexao.execute(
            `DELETE FROM ler_mais_tarde
             WHERE livro_id = ?`,
            [livroId]
        );

        // Excluir gêneros associados
        await conexao.execute(
            `DELETE FROM livro_generos
             WHERE livro_id = ?`,
            [livroId]
        );

        // Excluir volumes
        await conexao.execute(
            `DELETE FROM volumes
             WHERE livro_id = ?`,
            [livroId]
        );

        // Excluir livro
        await conexao.execute(
            `DELETE FROM livros
             WHERE id = ?`,
            [livroId]
        );

        await conexao.commit();

        // Remover capa do livro
        await removerArquivoCatalogo(livro.capa, pastaCapas);

        // Remover capas e PDFs dos volumes
        for (const volume of volumes) {
            await removerArquivoCatalogo(volume.capa, pastaCapas);
            await removerArquivoCatalogo(volume.arquivo_pdf, pastaPDFs);
        }

        return res.json({
            mensagem: "Livro e seus volumes foram excluídos com sucesso!"
        });

    } catch (erro) {

        if (conexao) await conexao.rollback();

        console.error("Erro ao excluir livro:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível excluir o livro."
        });

    } finally {

        if (conexao) conexao.release();

    }

});


// LISTAR GÊNEROS DISPONÍVEIS
app.get("/api/admin/generos", somenteAdmAPI, async (req, res) => {

    try {

        const [generos] = await db.query(
            "SELECT id, nome FROM generos ORDER BY nome ASC"
        );

        return res.json(generos);

    } catch (erro) {

        console.error("Erro ao buscar gêneros:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível carregar os gêneros."
        });
    }
});


// PESQUISAR LIVROS E VOLUMES
app.get("/api/admin/catalogo/buscar", somenteAdmAPI, async (req, res) => {

    try {

        const termo = req.query.q?.trim();

        if (!termo) {
            return res.status(400).json({
                mensagem: "Informe um título ou autor para pesquisar."
            });
        }

        const busca = `%${termo}%`;

        // Buscar livros
        const [livros] = await db.execute(
            `SELECT
                'livro' AS tipo,
                l.id,
                l.titulo,
                l.autor,
                l.categoria,
                l.sinopse,
                l.capa,
                NULL AS numero,
                GROUP_CONCAT(g.nome SEPARATOR '|||') AS generos
            FROM livros l
            LEFT JOIN livro_generos lg ON l.id = lg.livro_id
            LEFT JOIN generos g ON lg.genero_id = g.id
            WHERE l.titulo LIKE ?
               OR l.autor LIKE ?
            GROUP BY
                l.id, l.titulo, l.autor,
                l.categoria, l.sinopse, l.capa`,
            [busca, busca]
        );

        // Buscar volumes
        const [volumes] = await db.execute(
            `SELECT
                'volume' AS tipo,
                v.id,
                COALESCE(
                    v.titulo,
                    CONCAT(l.titulo, ' #', v.numero)
                ) AS titulo,
                l.titulo AS livro_titulo,
                l.autor,
                v.numero,
                v.capa
            FROM volumes v
            INNER JOIN livros l ON l.id = v.livro_id
            WHERE l.titulo LIKE ?
               OR l.autor LIKE ?
               OR v.titulo LIKE ?
               OR CAST(v.numero AS CHAR) LIKE ?
            ORDER BY l.titulo ASC, v.numero ASC`,
            [busca, busca, busca, busca]
        );

        const resultadoLivros = livros.map(livro => ({
            ...livro,
            capa: livro.capa
                ? `/capas/${path.basename(livro.capa)}`
                : null,
            generos: livro.generos
                ? livro.generos.split("|||")
                : []
        }));

        const resultadoVolumes = volumes.map(volume => ({
            ...volume,
            capa: volume.capa
                ? `/capas/${path.basename(volume.capa)}`
                : null
        }));

        return res.json([
            ...resultadoLivros,
            ...resultadoVolumes
        ]);

    } catch (erro) {

        console.error("Erro ao pesquisar catálogo:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível pesquisar o catálogo."
        });
    }
});


// EDITAR LIVRO
app.put(
    "/api/admin/livros/:id",
    somenteAdmAPI,
    upload.single("capa"),
    async (req, res) => {

        let conexao;
        let caminhoCapaAntiga = null;

        try {

            const livroId = Number(req.params.id);
            const { titulo, autor, categoria, sinopse } = req.body;

            const capaNova = req.file;

            if (!Number.isInteger(livroId) || livroId <= 0) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Livro inválido."
                });
            }

            if (!titulo?.trim() || !autor?.trim()) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Preencha o título e o autor."
                });
            }

            const categoriasPermitidas = ["Livro", "HQ", "Mangá"];

            if (!categoriasPermitidas.includes(categoria)) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Selecione uma categoria válida."
                });
            }

            if (capaNova && capaNova.size > 5 * 1024 * 1024) {
                await removerArquivosEnviados(req);

                return res.status(413).json({
                    mensagem: "A capa deve ter no máximo 5 MB."
                });
            }

            let generos = req.body.generos || [];

            if (!Array.isArray(generos)) {
                generos = [generos];
            }

            generos = [...new Set(generos)];

            conexao = await db.getConnection();
            await conexao.beginTransaction();

            const [livros] = await conexao.execute(
                "SELECT id, capa FROM livros WHERE id = ?",
                [livroId]
            );

            if (livros.length === 0) {
                throw new Error("LIVRO_NAO_ENCONTRADO");
            }

            caminhoCapaAntiga = livros[0].capa;

            let idsGeneros = [];

            if (generos.length > 0) {

                const [generosEncontrados] = await conexao.query(
                    "SELECT id, nome FROM generos WHERE nome IN (?)",
                    [generos]
                );

                if (generosEncontrados.length !== generos.length) {
                    throw new Error("GENERO_INVALIDO");
                }

                idsGeneros = generosEncontrados.map(genero => genero.id);
            }

            const caminhoCapa = capaNova
                ? `uploads/capas/${capaNova.filename}`
                : caminhoCapaAntiga;

            await conexao.execute(
                `UPDATE livros
                 SET titulo = ?,
                     autor = ?,
                     categoria = ?,
                     sinopse = ?,
                     capa = ?
                 WHERE id = ?`,
                [
                    titulo.trim(),
                    autor.trim(),
                    categoria,
                    sinopse?.trim() || null,
                    caminhoCapa,
                    livroId
                ]
            );

            // Atualizar gêneros
            await conexao.execute(
                "DELETE FROM livro_generos WHERE livro_id = ?",
                [livroId]
            );

            for (const idGenero of idsGeneros) {

                await conexao.execute(
                    `INSERT INTO livro_generos
                     (livro_id, genero_id)
                     VALUES (?, ?)`,
                    [livroId, idGenero]
                );
            }

            await conexao.commit();

            if (capaNova && caminhoCapaAntiga) {
                await removerArquivoAntigo(caminhoCapaAntiga);
            }

            return res.json({
                mensagem: "Livro atualizado com sucesso!"
            });

        } catch (erro) {

            if (conexao) await conexao.rollback();

            await removerArquivosEnviados(req);

            if (erro.message === "LIVRO_NAO_ENCONTRADO") {
                return res.status(404).json({
                    mensagem: "Livro não encontrado."
                });
            }

            if (erro.message === "GENERO_INVALIDO") {
                return res.status(400).json({
                    mensagem: "Um ou mais gêneros são inválidos."
                });
            }

            console.error("Erro ao editar livro:", erro);

            return res.status(500).json({
                mensagem: "Não foi possível atualizar o livro."
            });

        } finally {

            if (conexao) conexao.release();
        }
    }
);


// EDITAR VOLUME
app.put(
    "/api/admin/volumes/:id",
    somenteAdmAPI,
    upload.fields([
        { name: "capa", maxCount: 1 },
        { name: "pdf", maxCount: 1 }
    ]),
    async (req, res) => {

        let conexao;
        let capaAntiga = null;
        let pdfAntigo = null;

        try {

            const volumeId = Number(req.params.id);
            const numero = Number(req.body.numero);
            const titulo = req.body.titulo?.trim() || null;

            const capaNova = req.files?.capa?.[0];
            const pdfNovo = req.files?.pdf?.[0];

            if (!Number.isInteger(volumeId) || volumeId <= 0) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Volume inválido."
                });
            }

            if (!Number.isInteger(numero) || numero < 0) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Informe um número de volume válido."
                });
            }

            if (capaNova && capaNova.size > 5 * 1024 * 1024) {
                await removerArquivosEnviados(req);

                return res.status(413).json({
                    mensagem: "A capa deve ter no máximo 5 MB."
                });
            }

            let totalPaginas = null;

            // Se houver um PDF novo, contar suas páginas
            if (pdfNovo) {

                const bufferPDF = await fs.promises.readFile(pdfNovo.path);
                const dadosPDF = await pdfParse(bufferPDF);

                totalPaginas = dadosPDF.numpages;

                if (!totalPaginas || totalPaginas <= 0) {
                    await removerArquivosEnviados(req);

                    return res.status(400).json({
                        mensagem: "Não foi possível identificar as páginas do PDF."
                    });
                }
            }

            conexao = await db.getConnection();
            await conexao.beginTransaction();

            const [volumes] = await conexao.execute(
                `SELECT id, capa, arquivo_pdf
                 FROM volumes
                 WHERE id = ?`,
                [volumeId]
            );

            if (volumes.length === 0) {
                throw new Error("VOLUME_NAO_ENCONTRADO");
            }

            capaAntiga = volumes[0].capa;
            pdfAntigo = volumes[0].arquivo_pdf;

            const caminhoCapa = capaNova
                ? `uploads/capas/${capaNova.filename}`
                : capaAntiga;

            const caminhoPDF = pdfNovo
                ? `uploads/pdfs/${pdfNovo.filename}`
                : pdfAntigo;

            await conexao.execute(
                `UPDATE volumes
                 SET numero = ?,
                     titulo = ?,
                     capa = ?,
                     arquivo_pdf = ?,
                     total_paginas = COALESCE(?, total_paginas)
                 WHERE id = ?`,
                [
                    numero,
                    titulo,
                    caminhoCapa,
                    caminhoPDF,
                    totalPaginas,
                    volumeId
                ]
            );

            await conexao.commit();

            if (capaNova && capaAntiga) {
                await removerArquivoAntigo(capaAntiga);
            }

            if (pdfNovo && pdfAntigo) {
                await removerArquivoAntigo(pdfAntigo);
            }

            return res.json({
                mensagem: "Volume atualizado com sucesso!",
                totalPaginas
            });

        } catch (erro) {

            if (conexao) await conexao.rollback();

            await removerArquivosEnviados(req);

            if (erro.message === "VOLUME_NAO_ENCONTRADO") {
                return res.status(404).json({
                    mensagem: "Volume não encontrado."
                });
            }

            console.error("Erro ao editar volume:", erro);

            return res.status(500).json({
                mensagem: "Não foi possível atualizar o volume."
            });

        } finally {

            if (conexao) conexao.release();
        }
    }
);

app.post(
    "/api/livros",
    somenteAdmAPI,

    (req, res, next) => {
        upload.single("capa")(req, res, async erro => {

            if (erro) {
                await removerArquivosEnviados(req);

                const status = erro.code === "LIMIT_FILE_SIZE" ? 413 : 400;

                return res.status(status).json({
                    mensagem: erro.message
                });
            }

            next();
        });
    },

    async (req, res) => {

        const capa = req.file;
        let conexao;

        try {

            if (!capa) {
                return res.status(400).json({
                    mensagem: "O envio da capa é obrigatório."
                });
            }

            const { titulo, autor, sinopse, categoria } = req.body;

            if (!titulo?.trim() || !autor?.trim()) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Preencha o título e o autor."
                });
            }

            const categoriasPermitidas = ["Livro", "HQ", "Mangá"];

            if (!categoriasPermitidas.includes(categoria)) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Selecione uma categoria válida."
                });
            }

            if (capa.size > 5 * 1024 * 1024) {
                await removerArquivosEnviados(req);

                return res.status(413).json({
                    mensagem: "A capa deve ter no máximo 5 MB."
                });
            }

            let generos = req.body.generos || [];

            if (!Array.isArray(generos)) {
                generos = [generos];
            }

            generos = [...new Set(generos)];

            conexao = await db.getConnection();

            await conexao.beginTransaction();

            let idsGeneros = [];

            if (generos.length > 0) {

                const [generosEncontrados] = await conexao.query(
                    "SELECT id, nome FROM generos WHERE nome IN (?)",
                    [generos]
                );

                if (generosEncontrados.length !== generos.length) {
                    throw new Error("GENERO_INVALIDO");
                }

                idsGeneros = generosEncontrados.map(genero => genero.id);
            }

            const caminhoCapa = `uploads/capas/${capa.filename}`;

            const [resultado] = await conexao.execute(
                `INSERT INTO livros
                (titulo, autor, categoria, sinopse, capa)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    titulo.trim(),
                    autor.trim(),
                    categoria,
                    sinopse?.trim() || null,
                    caminhoCapa
                ]
            );

            const idLivro = resultado.insertId;

            for (const idGenero of idsGeneros) {
                await conexao.execute(
                    `INSERT INTO livro_generos
                    (livro_id, genero_id)
                    VALUES (?, ?)`,
                    [idLivro, idGenero]
                );
            }

            await conexao.commit();

            return res.status(201).json({
                mensagem: "Material cadastrado com sucesso!",
                id: idLivro
            });

        } catch (erro) {

            if (conexao) {
                await conexao.rollback();
            }

            await removerArquivosEnviados(req);

            if (erro.message === "GENERO_INVALIDO") {
                return res.status(400).json({
                    mensagem: "Um ou mais gêneros selecionados são inválidos."
                });
            }

            console.error("Erro ao cadastrar material:", erro);

            return res.status(500).json({
                mensagem: "Não foi possível cadastrar o material."
            });

        } finally {

            if (conexao) {
                conexao.release();
            }
        }
    }
);


// Cadastrar um volume para um livro existente

app.post(
    "/api/livros/:id/volumes",
    somenteAdmAPI,
    upload.fields([
        { name: "capa", maxCount: 1 },
        { name: "pdf", maxCount: 1 }
    ]),
    async (req, res) => {

        try {

            const livroId = Number(req.params.id);
            const numero = Number(req.body.numero);
            const titulo = req.body.titulo?.trim() || null;

            const capa = req.files?.capa?.[0];
            const pdf = req.files?.pdf?.[0];

            // Validar ID e número
            if (!Number.isInteger(livroId) || livroId <= 0) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Material inválido."
                });
            }

            if (!Number.isInteger(numero) || numero < 0) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Informe um número de volume válido."
                });
            }

            // Verificar arquivos
            if (!capa || !pdf) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Envie a capa e o PDF do volume."
                });
            }

            // Verificar se o material existe
            const [livros] = await db.execute(
                "SELECT id FROM livros WHERE id = ?",
                [livroId]
            );

            if (livros.length === 0) {
                await removerArquivosEnviados(req);

                return res.status(404).json({
                    mensagem: "Material não encontrado."
                });
            }

            // Descobrir quantidade de páginas
            const bufferPDF = await fs.promises.readFile(pdf.path);

            const dadosPDF = await pdfParse(bufferPDF);

            const totalPaginas = dadosPDF.numpages;

            if (!totalPaginas || totalPaginas <= 0) {
                await removerArquivosEnviados(req);

                return res.status(400).json({
                    mensagem: "Não foi possível identificar as páginas do PDF."
                });
            }

            // Salvar volume no banco
            const [resultado] = await db.execute(
                `INSERT INTO volumes
                (livro_id, numero, titulo, capa, arquivo_pdf, total_paginas)
                VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    livroId,
                    numero,
                    titulo,
                    path.relative(__dirname, capa.path),
                    path.relative(__dirname, pdf.path),
                    totalPaginas
                ]
            );

            return res.status(201).json({
                mensagem: "Volume cadastrado com sucesso!",
                volumeId: resultado.insertId,
                totalPaginas
            });

        } catch (erro) {

            console.error("Erro ao cadastrar volume:", erro);

            await removerArquivosEnviados(req);

            if (erro.code === "ER_DUP_ENTRY") {
                return res.status(409).json({
                    mensagem: "Esse número de volume já está cadastrado para este material."
                });
            }

            return res.status(500).json({
                mensagem: "Erro interno ao cadastrar volume."
            });

        }

    }
);


// Página de login: acesso público
app.get("/", (req, res) =>
{
    res.sendFile(path.join(__dirname, "../html/index.html"));
});

app.get("/html/index.html", (req, res) => 
{
    res.sendFile(path.join(__dirname, "../html/index.html"));
});

// Página de administrador
app.get("/html/adm.html", somenteAdm, (req, res) => 
{
    res.sendFile(path.join(__dirname, "../html/adm.html"));
});

// Cadastro de livros
app.get("/html/cadastroLivros.html", somenteAdm, (req, res) => 
{
    res.sendFile(path.join(__dirname, "../html/cadastroLivros.html"));
});

// Editar o catálogo
app.get("/html/editarLivros.html", somenteAdm, (req, res) => 
{
    res.sendFile(path.join(__dirname, "../html/editarLivros.html"));
});

// Excluir do catálogo
app.get("/html/excluirLivros.html", somenteAdm, (req, res) => 
{
    res.sendFile(path.join(__dirname, "../html/excluirLivros.html"));
});

// Gerenciamento de grupos
app.get("/html/gerenciarGrupos.html", somenteAdm, (req, res) => 
{
    res.sendFile(path.join(__dirname, "../html/gerenciarGrupos.html"));
});

// Página inicial do usuário
app.get("/html/pagInicial_user.html", usuarioAutenticado, (req, res) => 
{
    res.sendFile(path.join(__dirname, "../html/pagInicial_user.html"));
});

// Página de perfil do usuário
app.get("/html/perfilUser.html", usuarioAutenticado, (req, res) => 
{
    res.sendFile(path.join(__dirname, "../html/perfilUser.html"));
});

// Página de detalhes do material
app.get("/html/livroDetalhes.html", usuarioAutenticado, (req, res) => {
    res.sendFile(path.join(__dirname, "../html/livroDetalhes.html"));
});


app.get("/api/perfil", usuarioAutenticado, async (req, res) => {
    try {
        const usuarioId = req.session.usuario.id;
        const grupo = req.session.usuario.grupo;

        // Informações do usuário
        const [usuarios] = await db.execute(
            `SELECT id, nome, grupo, foto_perfil
            FROM usuarios
            WHERE id = ?`,
            [usuarioId]
        );

        if (usuarios.length === 0) {
            return res.status(404).json({
                mensagem: "Usuário não encontrado."
            });
        }

        // Estatísticas de leitura
        const [estatisticas] = await db.execute(
            `SELECT
                COALESCE(SUM(p.ultima_pagina), 0)
                    AS paginas_lidas,

                COUNT(DISTINCT CASE
                    WHEN p.ultima_pagina > 0
                    THEN v.id
                END) AS volumes_iniciados,

                COUNT(DISTINCT CASE
                    WHEN p.ultima_pagina > 0
                    AND p.ultima_pagina < v.total_paginas
                    THEN v.id
                END) AS volumes_em_andamento,

                COUNT(DISTINCT CASE
                    WHEN p.ultima_pagina >= v.total_paginas
                    THEN v.id
                END) AS volumes_finalizados

            FROM progresso_leitura p

            INNER JOIN volumes v
                ON v.id = p.volume_id

            WHERE p.usuario_id = ?`,
            [usuarioId]
        );

        // Quantidade de livros em Quero ler
        const [queroLer] = await db.execute(
            `SELECT COUNT(*) AS total
            FROM ler_mais_tarde
            WHERE usuario_id = ?`,
            [usuarioId]
        );

        // Quantidade de livros favoritos
        const [favoritos] = await db.execute(
            `SELECT COUNT(*) AS total
             FROM favoritos
             WHERE usuario_id = ?`,
            [usuarioId]
        );

        // Ranking do grupo
        const [ranking] = await db.execute(
            `SELECT
                u.id,
                u.nome,
                COALESCE(SUM(p.ultima_pagina), 0)
                    AS paginas_lidas

             FROM usuarios u

             LEFT JOIN progresso_leitura p
                ON p.usuario_id = u.id

             WHERE u.grupo = ?
               AND u.classe = 'Usuario'

             GROUP BY u.id, u.nome

             ORDER BY paginas_lidas DESC, u.nome ASC`,
            [grupo]
        );

        // Histórico de atividades
        const [historico] = await db.execute(
            `SELECT
                h.id,
                h.tipo,
                h.data_evento,

                l.id AS livro_id,
                v.id AS volume_id,
                l.titulo,

                COALESCE(NULLIF(v.capa, ''), l.capa) AS capa,

                v.numero AS volume_numero,
                v.titulo AS volume_titulo,

                h.total_paginas,
                h.pagina_inicial,
                h.pagina_final,
                h.paginas_lidas,
                h.porcentagem

            FROM historico_leitura h

            INNER JOIN livros l
                ON l.id = h.livro_id

            LEFT JOIN volumes v
                ON v.id = h.volume_id

            WHERE h.usuario_id = ?

            ORDER BY h.data_evento DESC, h.id DESC

            LIMIT 50`,
            [usuarioId]
        );

        // Livros favoritos
        const [listaFavoritos] = await db.execute(
            `SELECT
                l.id,
                l.titulo,
                l.autor,
                l.capa

            FROM favoritos f

            INNER JOIN livros l
                ON l.id = f.livro_id

            WHERE f.usuario_id = ?

            ORDER BY f.criado_em DESC`,
            [usuarioId]
        );

        return res.json({
            usuario: {
                ...usuarios[0],
                foto_perfil: usuarios[0].foto_perfil
                    ? `/fotos-perfil/${path.basename(usuarios[0].foto_perfil)}`
                    : null
            },

            estatisticas: {
                ...estatisticas[0],

                paginas_lidas: Number(
                    estatisticas[0].paginas_lidas
                ),

                volumes_iniciados: Number(
                    estatisticas[0].volumes_iniciados
                ),

                volumes_em_andamento: Number(
                    estatisticas[0].volumes_em_andamento
                ),

                volumes_finalizados: Number(
                    estatisticas[0].volumes_finalizados
                ),

                livros_mais_tarde: Number(
                    queroLer[0].total
                ),

                livros_favoritos: Number(
                    favoritos[0].total
                )
            },

            ranking: ranking.map((usuario, index) => ({
                ...usuario,
                posicao: index + 1,
                paginas_lidas: Number(usuario.paginas_lidas)
            })),
            historico,
            favoritos: listaFavoritos.map(livro => ({
                ...livro,
                capa: livro.capa
                    ? `/capas/${path.basename(livro.capa)}`
                    : null
            }))
        });

    } catch (erro) {
        console.error("Erro ao carregar perfil:", erro);

        return res.status(500).json({
            mensagem: "Não foi possível carregar o perfil."
        });
    }
});

// ALTERAR FOTO DE PERFIL
app.post(
    "/api/perfil/foto",
    usuarioAutenticado,

    (req, res, next) => {

        uploadFotoPerfil.single("fotoPerfil")(req, res, erro => {

            if (erro) {

                const status = erro.code === "LIMIT_FILE_SIZE"
                    ? 413
                    : 400;

                return res.status(status).json({
                    erro: erro.code === "LIMIT_FILE_SIZE"
                        ? "A foto deve ter no máximo 5 MB."
                        : erro.message
                });
            }

            next();
        });

    },

    async (req, res) => {

        const usuarioId = req.session.usuario.id;
        const foto = req.file;

        try {

            if (!foto) {
                return res.status(400).json({
                    erro: "Selecione uma foto."
                });
            }

            // Buscar foto anterior
            const [usuarios] = await db.execute(
                `SELECT foto_perfil
                 FROM usuarios
                 WHERE id = ?`,
                [usuarioId]
            );

            if (usuarios.length === 0) {

                await removerArquivosEnviados(req);

                return res.status(404).json({
                    erro: "Usuário não encontrado."
                });
            }

            const fotoAnterior = usuarios[0].foto_perfil;

            const caminhoFoto = `uploads/fotos-perfil/${foto.filename}`;

            // Atualizar foto no banco
            await db.execute(
                `UPDATE usuarios
                 SET foto_perfil = ?
                 WHERE id = ?`,
                [caminhoFoto, usuarioId]
            );

            // Remover foto anterior, se existir
            if (fotoAnterior) {

                const nomeAnterior = path.basename(fotoAnterior);

                const caminhoAnterior = path.join(
                    pastaFotosPerfil,
                    nomeAnterior
                );

                if (fs.existsSync(caminhoAnterior)) {
                    await fs.promises.unlink(caminhoAnterior);
                }
            }

            return res.json({
                mensagem: "Foto de perfil atualizada!",
                foto_perfil: `/fotos-perfil/${foto.filename}`
            });

        } catch (erro) {

            await removerArquivosEnviados(req);

            console.error("Erro ao atualizar foto de perfil:", erro);

            return res.status(500).json({
                erro: "Não foi possível atualizar a foto de perfil."
            });
        }
    }
);


// Rota de login

app.post("/login", async (req, res) => 
{
    const { grupo, nome, senha, adm } = req.body;

    try
    {
        // Verificar se a senha foi preenchida
        if (!senha)
        {
            return res.status(400).json
            ({
                mensagem: "Digite sua senha."
            });
        }

        // LOGIN DE ADMINISTRADOR
        if (adm === true) 
        {

            const [administradores] = await db.execute
            (
                `SELECT id, nome, senha, classe
                FROM usuarios
                WHERE classe = 'Adm'`
            );

            for (const administrador of administradores)
            {
                const senhaCorreta = await bcrypt.compare
                (
                    senha,
                    administrador.senha
                );

                if (senhaCorreta)
                {
                    await iniciarSessao(req, administrador);

                    return res.status(200).json
                    ({
                        mensagem: "Login realizado com sucesso!",
                        classe: "Adm"
                    });
                }
            }

            return res.status(401).json
            ({
                mensagem: "Senha de administrador incorreta."
            });
        }

        // LOGIN DE USUÁRIO NORMAL
        if (!grupo || !nome)
        {
            return res.status(400).json
            ({
                mensagem: "Selecione seu grupo e seu nome."
            });
        }

        const [usuarios] = await db.execute
        (
            `SELECT id, nome, grupo, senha, classe
            FROM usuarios
            WHERE nome = ? AND grupo = ?`,
            [nome, grupo]
        );

        if (usuarios.length === 0)
        {
            return res.status(401).json
            ({
                mensagem: "Nome ou grupo incorreto."
            });
        }

        // Primeiro, identificar o usuário
        const usuario = usuarios[0];

        // Depois, verificar a senha
        const senhaCorreta = await bcrypt.compare
        (
            senha,
            usuario.senha
        );

        if (!senhaCorreta)
        {
            return res.status(401).json
            ({
                mensagem: "Senha incorreta."
            });
        }

        // Somente depois criar a sessão
        await iniciarSessao(req, usuario);

        return res.status(200).json
        ({
            mensagem: "Login realizado com sucesso!",
            classe: usuario.classe
        });
    }
    
    catch (erro)
    {
        console.error("Erro no login:", erro);

        return res.status(500).json
        ({
            mensagem: "Erro interno no servidor."
        });
    }
});


// Iniciar servidor
async function iniciarServidor()
{
    try
    {
        // Testar conexão
        const conexao = await db.getConnection();

        console.log("Conectado ao MySQL!");
        conexao.release();

        // Cadastrar usuários iniciais
        await cadastrarUsuarios(db);

        // Iniciar servidor
        app.listen(PORTA, () =>
        {
            console.log
            (
                `Servidor funcionando em http://localhost:${PORTA}`
            );
        });

    }
    
    catch (erro) 
    {
        console.error("Erro ao iniciar servidor:", erro.message);
    }
}

iniciarServidor();