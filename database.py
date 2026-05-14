import sqlite3
import os
from werkzeug.security import generate_password_hash
from datetime import datetime, timedelta
import shutil
import json

DB_PATH = os.path.join(os.path.dirname(__file__), 'estoque.db')
BACKUP_DIR = os.path.join(os.path.dirname(__file__), 'backups')
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), 'uploads')
ARCHIVE_DIR = os.path.join(UPLOAD_DIR, 'arquivo')


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    os.makedirs(ARCHIVE_DIR, exist_ok=True)

    conn = get_db()
    cursor = conn.cursor()

    cursor.executescript("""
        CREATE TABLE IF NOT EXISTS usuarios (
            id INTEGER PRIMARY KEY,
            nome TEXT NOT NULL,
            usuario TEXT UNIQUE NOT NULL,
            senha_hash TEXT NOT NULL,
            perfil TEXT NOT NULL CHECK(perfil IN ('operador', 'gestor', 'diretor')),
            ativo BOOLEAN DEFAULT 1,
            senha_temporaria BOOLEAN DEFAULT 0,
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS movimentos (
            id INTEGER PRIMARY KEY,
            tipo TEXT NOT NULL CHECK(tipo IN ('entrada', 'saida', 'devolucao')),
            status_recebimento TEXT CHECK(status_recebimento IN ('conforme', 'com_divergencia')),
            divergencia_descricao TEXT,
            categoria TEXT NOT NULL,
            ordem_compra TEXT,
            ordem_venda TEXT,
            ordem_compra_origem TEXT,
            fornecedor TEXT,
            cliente TEXT,
            nota_fiscal TEXT,
            nota_fiscal_devolucao TEXT,
            motivo_devolucao TEXT,
            transportadora TEXT,
            motorista TEXT,
            placa_veiculo TEXT,
            quantidade REAL,
            peso_bruto REAL,
            peso_liquido REAL,
            localizacao TEXT,
            fotos_json TEXT,
            observacoes TEXT,
            numero_sequencial INTEGER UNIQUE,
            valor_financeiro REAL,
            dados_json TEXT NOT NULL,
            uuid_cliente TEXT UNIQUE,
            status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'estornado')),
            usuario_id INTEGER REFERENCES usuarios(id),
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS notificacoes (
            id INTEGER PRIMARY KEY,
            tipo_acao TEXT NOT NULL CHECK(tipo_acao IN ('entrada', 'saida', 'devolucao', 'alteracao', 'exclusao', 'divergencia', 'solicitacao', 'aprovacao', 'sincronizacao')),
            prioridade TEXT DEFAULT 'normal' CHECK(prioridade IN ('normal', 'alta')),
            movimento_id INTEGER REFERENCES movimentos(id),
            descricao TEXT NOT NULL,
            destinatario_id INTEGER REFERENCES usuarios(id),
            lida_gestor BOOLEAN DEFAULT 0,
            lida_diretor BOOLEAN DEFAULT 0,
            lida BOOLEAN DEFAULT 0,
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS solicitacoes (
            id INTEGER PRIMARY KEY,
            movimento_id INTEGER REFERENCES movimentos(id),
            tipo TEXT NOT NULL CHECK(tipo IN ('edicao', 'estorno')),
            motivo TEXT NOT NULL,
            dados_novos_json TEXT,
            status TEXT DEFAULT 'pendente' CHECK(status IN ('pendente', 'aprovado', 'rejeitado')),
            solicitante_id INTEGER REFERENCES usuarios(id),
            aprovador_id INTEGER REFERENCES usuarios(id),
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
            resolvido_em DATETIME
        );

        CREATE TABLE IF NOT EXISTS conferencias (
            id INTEGER PRIMARY KEY,
            categoria TEXT NOT NULL,
            usuario_id INTEGER REFERENCES usuarios(id),
            resultado_json TEXT NOT NULL,
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS rascunhos (
            id INTEGER PRIMARY KEY,
            usuario_id INTEGER REFERENCES usuarios(id),
            tipo TEXT NOT NULL CHECK(tipo IN ('entrada', 'saida', 'devolucao')),
            categoria TEXT,
            dados_json TEXT,
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
            atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS log_localizacao (
            id INTEGER PRIMARY KEY,
            movimento_id INTEGER REFERENCES movimentos(id),
            localizacao_anterior TEXT,
            localizacao_nova TEXT,
            usuario_id INTEGER REFERENCES usuarios(id),
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS solicitacoes_negativo (
            id INTEGER PRIMARY KEY,
            movimento_pendente_json TEXT NOT NULL,
            saldo_atual REAL,
            quantidade_solicitada REAL,
            categoria TEXT NOT NULL,
            status TEXT DEFAULT 'pendente' CHECK(status IN ('pendente', 'aprovado', 'rejeitado')),
            solicitante_id INTEGER REFERENCES usuarios(id),
            aprovador_id INTEGER REFERENCES usuarios(id),
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
            resolvido_em DATETIME
        );

        CREATE TABLE IF NOT EXISTS feedbacks (
            id INTEGER PRIMARY KEY,
            nota INTEGER CHECK(nota BETWEEN 1 AND 5),
            comentario TEXT,
            usuario_id INTEGER REFERENCES usuarios(id),
            criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_movimentos_tipo ON movimentos(tipo);
        CREATE INDEX IF NOT EXISTS idx_movimentos_categoria ON movimentos(categoria);
        CREATE INDEX IF NOT EXISTS idx_movimentos_ordem_compra ON movimentos(ordem_compra);
        CREATE INDEX IF NOT EXISTS idx_movimentos_ordem_venda ON movimentos(ordem_venda);
        CREATE INDEX IF NOT EXISTS idx_movimentos_fornecedor ON movimentos(fornecedor);
        CREATE INDEX IF NOT EXISTS idx_movimentos_cliente ON movimentos(cliente);
        CREATE INDEX IF NOT EXISTS idx_movimentos_nota_fiscal ON movimentos(nota_fiscal);
        CREATE INDEX IF NOT EXISTS idx_movimentos_status ON movimentos(status);
        CREATE INDEX IF NOT EXISTS idx_movimentos_usuario ON movimentos(usuario_id);
        CREATE INDEX IF NOT EXISTS idx_movimentos_criado ON movimentos(criado_em);
        CREATE INDEX IF NOT EXISTS idx_movimentos_uuid ON movimentos(uuid_cliente);
        CREATE INDEX IF NOT EXISTS idx_notificacoes_destinatario ON notificacoes(destinatario_id);
        CREATE INDEX IF NOT EXISTS idx_solicitacoes_status ON solicitacoes(status);
        CREATE INDEX IF NOT EXISTS idx_solicitacoes_neg_status ON solicitacoes_negativo(status);
        CREATE INDEX IF NOT EXISTS idx_rascunhos_usuario ON rascunhos(usuario_id);
    """)

    admin = cursor.execute("SELECT id FROM usuarios WHERE usuario = 'admin'").fetchone()
    if not admin:
        cursor.execute(
            "INSERT INTO usuarios (nome, usuario, senha_hash, perfil, senha_temporaria) VALUES (?, ?, ?, ?, ?)",
            ('Administrador', 'admin', generate_password_hash('admin123', method='pbkdf2:sha256'), 'diretor', 1)
        )

    conn.commit()
    conn.close()


def get_next_sequencial(conn):
    row = conn.execute("SELECT MAX(numero_sequencial) FROM movimentos").fetchone()
    current_max = row[0] if row[0] is not None else 0
    return current_max + 1


def calcular_saldo(conn, categoria):
    if categoria in ('Transformadores no Estado', 'Caixa e Núcleo', 'Óleo'):
        campo = 'quantidade'
    else:
        campo = 'peso_liquido'

    entradas = conn.execute(
        f"SELECT COALESCE(SUM({campo}), 0) FROM movimentos WHERE categoria = ? AND tipo = 'entrada' AND status = 'ativo'",
        (categoria,)
    ).fetchone()[0]

    devolucoes = conn.execute(
        f"SELECT COALESCE(SUM({campo}), 0) FROM movimentos WHERE categoria = ? AND tipo = 'devolucao' AND status = 'ativo'",
        (categoria,)
    ).fetchone()[0]

    saidas = conn.execute(
        f"SELECT COALESCE(SUM({campo}), 0) FROM movimentos WHERE categoria = ? AND tipo = 'saida' AND status = 'ativo'",
        (categoria,)
    ).fetchone()[0]

    return entradas + devolucoes - saidas


def calcular_saldo_por_oc(conn, categoria, ordem_compra):
    if categoria in ('Transformadores no Estado', 'Caixa e Núcleo', 'Óleo'):
        campo = 'quantidade'
    else:
        campo = 'peso_liquido'

    entradas = conn.execute(
        f"SELECT COALESCE(SUM({campo}), 0) FROM movimentos WHERE categoria = ? AND ordem_compra = ? AND tipo = 'entrada' AND status = 'ativo'",
        (categoria, ordem_compra)
    ).fetchone()[0]

    devolucoes_oc = conn.execute(
        f"SELECT COALESCE(SUM({campo}), 0) FROM movimentos WHERE categoria = ? AND ordem_compra_origem = ? AND tipo = 'devolucao' AND status = 'ativo'",
        (categoria, ordem_compra)
    ).fetchone()[0]

    saidas_oc = conn.execute(
        f"SELECT COALESCE(SUM({campo}), 0) FROM movimentos WHERE categoria = ? AND ordem_compra_origem = ? AND tipo = 'saida' AND status = 'ativo'",
        (categoria, ordem_compra)
    ).fetchone()[0]

    return entradas + devolucoes_oc - saidas_oc


def criar_notificacao(conn, tipo_acao, descricao, movimento_id=None, prioridade='normal', destinatario_id=None):
    conn.execute(
        "INSERT INTO notificacoes (tipo_acao, descricao, movimento_id, prioridade, destinatario_id) VALUES (?, ?, ?, ?, ?)",
        (tipo_acao, descricao, movimento_id, prioridade, destinatario_id)
    )


def fazer_backup():
    if not os.path.exists(DB_PATH):
        return None

    os.makedirs(BACKUP_DIR, exist_ok=True)
    timestamp = datetime.now().strftime('%Y-%m-%d')
    backup_path = os.path.join(BACKUP_DIR, f'estoque_{timestamp}.db')
    shutil.copy2(DB_PATH, backup_path)

    backups = sorted([
        f for f in os.listdir(BACKUP_DIR) if f.startswith('estoque_') and f.endswith('.db')
    ])
    while len(backups) > 30:
        os.remove(os.path.join(BACKUP_DIR, backups.pop(0)))

    return backup_path


def compactar_fotos_antigas():
    try:
        from PIL import Image
    except ImportError:
        return 0

    count = 0
    agora = datetime.now()
    limite = agora - timedelta(days=90)

    if not os.path.exists(UPLOAD_DIR):
        return 0

    for filename in os.listdir(UPLOAD_DIR):
        filepath = os.path.join(UPLOAD_DIR, filename)
        if not os.path.isfile(filepath):
            continue
        if not filename.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
            continue

        mod_time = datetime.fromtimestamp(os.path.getmtime(filepath))
        if mod_time < limite:
            try:
                img = Image.open(filepath)
                img.thumbnail((200, 200))
                archive_path = os.path.join(ARCHIVE_DIR, filename)
                img.save(archive_path, quality=60, optimize=True)
                os.remove(filepath)
                count += 1
            except Exception:
                continue

    return count


CATEGORIAS = [
    'Transformadores no Estado',
    'Bobinas de Aço Silício',
    'Chapas de Aço Silício',
    'Caixa e Núcleo',
    'Cobre',
    'Alumínio',
    'Óleo'
]

CATEGORIAS_POR_PESO = ['Bobinas de Aço Silício', 'Chapas de Aço Silício', 'Cobre', 'Alumínio']
CATEGORIAS_POR_QUANTIDADE = ['Transformadores no Estado', 'Caixa e Núcleo', 'Óleo']
