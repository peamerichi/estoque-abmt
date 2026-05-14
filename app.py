from flask import Flask, request, jsonify, session, send_from_directory, render_template, send_file
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
from datetime import datetime, timedelta
import os
import json
import uuid
import io
import qrcode
from PIL import Image
from database import (
    get_db, init_db, get_next_sequencial, calcular_saldo, calcular_saldo_por_oc,
    criar_notificacao, fazer_backup, compactar_fotos_antigas,
    CATEGORIAS, CATEGORIAS_POR_PESO, CATEGORIAS_POR_QUANTIDADE,
    UPLOAD_DIR, ARCHIVE_DIR
)

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'dev-secret-key-change-in-production')
app.permanent_session_lifetime = timedelta(minutes=30)

ITEMS_PER_PAGE = 30


# ── Decorators ──

def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Não autenticado'}), 401
        session.permanent = True
        return f(*args, **kwargs)
    return decorated


def gestor_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Não autenticado'}), 401
        if session.get('perfil') not in ('gestor', 'diretor'):
            return jsonify({'error': 'Acesso negado'}), 403
        session.permanent = True
        return f(*args, **kwargs)
    return decorated


def diretor_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Não autenticado'}), 401
        if session.get('perfil') != 'diretor':
            return jsonify({'error': 'Acesso negado'}), 403
        session.permanent = True
        return f(*args, **kwargs)
    return decorated


# ── Pages ──

@app.route('/')
def index():
    return render_template('index.html')


@app.route('/uploads/<path:filename>')
def uploaded_file(filename):
    if os.path.exists(os.path.join(UPLOAD_DIR, filename)):
        return send_from_directory(UPLOAD_DIR, filename)
    return send_from_directory(ARCHIVE_DIR, filename)


# ── Auth ──

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    conn = get_db()
    user = conn.execute(
        "SELECT * FROM usuarios WHERE usuario = ? AND ativo = 1", (data.get('usuario', ''),)
    ).fetchone()
    conn.close()

    if not user or not check_password_hash(user['senha_hash'], data.get('senha', '')):
        return jsonify({'error': 'Usuário ou senha inválidos'}), 401

    session.permanent = True
    session['user_id'] = user['id']
    session['perfil'] = user['perfil']
    session['nome'] = user['nome']

    return jsonify({
        'id': user['id'],
        'nome': user['nome'],
        'perfil': user['perfil'],
        'senha_temporaria': bool(user['senha_temporaria'])
    })


@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'ok': True})


@app.route('/api/me', methods=['GET'])
def me():
    if 'user_id' not in session:
        return jsonify({'authenticated': False}), 401
    conn = get_db()
    user = conn.execute("SELECT id, nome, perfil, senha_temporaria FROM usuarios WHERE id = ? AND ativo = 1", (session['user_id'],)).fetchone()
    conn.close()
    if not user:
        session.clear()
        return jsonify({'authenticated': False}), 401
    return jsonify({
        'id': user['id'],
        'nome': user['nome'],
        'perfil': user['perfil'],
        'senha_temporaria': bool(user['senha_temporaria'])
    })


@app.route('/api/usuario/trocar-senha', methods=['PUT'])
@login_required
def trocar_senha():
    data = request.json
    conn = get_db()
    user = conn.execute("SELECT * FROM usuarios WHERE id = ?", (session['user_id'],)).fetchone()

    if not check_password_hash(user['senha_hash'], data.get('senha_atual', '')):
        conn.close()
        return jsonify({'error': 'Senha atual incorreta'}), 400

    nova = data.get('nova_senha', '')
    if len(nova) < 4:
        conn.close()
        return jsonify({'error': 'A nova senha deve ter pelo menos 4 caracteres'}), 400

    conn.execute(
        "UPDATE usuarios SET senha_hash = ?, senha_temporaria = 0 WHERE id = ?",
        (generate_password_hash(nova, method='pbkdf2:sha256'), session['user_id'])
    )
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


# ── Categorias ──

@app.route('/api/categorias', methods=['GET'])
@login_required
def listar_categorias():
    return jsonify(CATEGORIAS)


# ── Movimento (entrada/saída/devolução) ──

@app.route('/api/movimento', methods=['POST'])
@login_required
def registrar_movimento():
    data = request.json
    tipo = data.get('tipo')
    categoria = data.get('categoria')
    uuid_cliente = data.get('uuid_cliente')

    if tipo not in ('entrada', 'saida', 'devolucao'):
        return jsonify({'error': 'Tipo inválido'}), 400
    if categoria not in CATEGORIAS:
        return jsonify({'error': 'Categoria inválida'}), 400

    conn = get_db()

    if uuid_cliente:
        existing = conn.execute("SELECT id FROM movimentos WHERE uuid_cliente = ?", (uuid_cliente,)).fetchone()
        if existing:
            conn.close()
            return jsonify({'error': 'Registro duplicado', 'duplicado': True}), 409

    quantidade = data.get('quantidade')
    peso_liquido = data.get('peso_liquido')

    if tipo in ('saida', 'devolucao'):
        if categoria in CATEGORIAS_POR_QUANTIDADE:
            valor_saida = quantidade or 0
        else:
            valor_saida = peso_liquido or 0

        if tipo == 'devolucao' and data.get('ordem_compra_origem'):
            saldo = calcular_saldo_por_oc(conn, categoria, data['ordem_compra_origem'])
        else:
            saldo = calcular_saldo(conn, categoria)

        if valor_saida > saldo:
            conn.close()
            unidade = 'litros' if categoria == 'Óleo' else ('unidades' if categoria in CATEGORIAS_POR_QUANTIDADE else 'kg')
            return jsonify({
                'error': 'Saldo insuficiente',
                'saldo_atual': saldo,
                'solicitado': valor_saida,
                'unidade': unidade,
                'requer_autorizacao': True
            }), 422

    numero_sequencial = get_next_sequencial(conn)

    conn.execute("""
        INSERT INTO movimentos (
            tipo, categoria, ordem_compra, ordem_venda, ordem_compra_origem,
            fornecedor, cliente, nota_fiscal, nota_fiscal_devolucao, motivo_devolucao,
            transportadora, motorista, placa_veiculo,
            quantidade, peso_bruto, peso_liquido, localizacao,
            fotos_json, observacoes, numero_sequencial, dados_json,
            uuid_cliente, status_recebimento, divergencia_descricao, usuario_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        tipo, categoria,
        data.get('ordem_compra'), data.get('ordem_venda'), data.get('ordem_compra_origem'),
        data.get('fornecedor'), data.get('cliente'),
        data.get('nota_fiscal'), data.get('nota_fiscal_devolucao'), data.get('motivo_devolucao'),
        data.get('transportadora'), data.get('motorista'), data.get('placa_veiculo'),
        quantidade, data.get('peso_bruto'), peso_liquido,
        data.get('localizacao'),
        json.dumps(data.get('fotos', [])),
        data.get('observacoes'), numero_sequencial,
        json.dumps(data.get('dados_especificos') or data.get('dados') or {}),
        uuid_cliente,
        data.get('status_recebimento'), data.get('divergencia_descricao'),
        session['user_id']
    ))

    mov_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

    prioridade = 'alta' if data.get('status_recebimento') == 'com_divergencia' else 'normal'
    tipo_notif = 'divergencia' if prioridade == 'alta' else tipo
    descricao = f"{tipo.upper()}: {categoria}"
    if quantidade:
        un = 'L' if categoria == 'Óleo' else 'un'
        descricao += f" — {quantidade} {un}"
    elif peso_liquido:
        descricao += f" — {peso_liquido} kg"
    descricao += f" por {session['nome']}"

    criar_notificacao(conn, tipo_notif, descricao, mov_id, prioridade)

    conn.commit()
    conn.close()

    return jsonify({
        'id': mov_id,
        'numero_sequencial': numero_sequencial,
        'tipo': tipo
    }), 201


# ── Saldo ──

@app.route('/api/saldo', methods=['GET'])
@login_required
def saldo_geral():
    conn = get_db()
    resultado = []
    for cat in CATEGORIAS:
        saldo = calcular_saldo(conn, cat)
        unidade = 'L' if cat == 'Óleo' else ('un' if cat in CATEGORIAS_POR_QUANTIDADE else 'kg')
        resultado.append({'categoria': cat, 'saldo': saldo, 'unidade': unidade})
    conn.close()
    return jsonify(resultado)


@app.route('/api/saldo/<categoria>', methods=['GET'])
@login_required
def saldo_detalhado(categoria):
    if categoria not in CATEGORIAS:
        return jsonify({'error': 'Categoria inválida'}), 400

    conn = get_db()
    page = request.args.get('page', 1, type=int)
    offset = (page - 1) * ITEMS_PER_PAGE

    filtros = ["categoria = ?", "tipo = 'entrada'", "status = 'ativo'"]
    params = [categoria]

    loc = request.args.get('localizacao')
    if loc:
        filtros.append("localizacao LIKE ?")
        params.append(f"%{loc}%")

    where = " AND ".join(filtros)

    total = conn.execute(f"SELECT COUNT(*) FROM movimentos WHERE {where}", params).fetchone()[0]

    items = conn.execute(
        f"SELECT * FROM movimentos WHERE {where} ORDER BY criado_em DESC LIMIT ? OFFSET ?",
        params + [ITEMS_PER_PAGE, offset]
    ).fetchall()

    resultado = []
    for item in items:
        saidas = conn.execute(
            """SELECT COALESCE(SUM(CASE WHEN ? IN ('Transformadores no Estado','Caixa e Núcleo','Óleo')
                THEN quantidade ELSE peso_liquido END), 0)
               FROM movimentos WHERE ordem_compra_origem = ? AND categoria = ?
               AND tipo IN ('saida','devolucao') AND status = 'ativo'""",
            (categoria, item['ordem_compra'], categoria)
        ).fetchone()[0]

        campo_saldo = item['quantidade'] if categoria in CATEGORIAS_POR_QUANTIDADE else item['peso_liquido']
        saldo_item = (campo_saldo or 0) - saidas

        if saldo_item <= 0:
            continue

        d = dict(item)
        d['dados_especificos'] = json.loads(d.get('dados_json') or '{}')
        d['fotos'] = json.loads(d.get('fotos_json') or '[]')
        d['saldo_item'] = saldo_item
        if session.get('perfil') == 'operador':
            d.pop('valor_financeiro', None)
        resultado.append(d)

    conn.close()
    return jsonify({'items': resultado, 'total': total, 'page': page, 'per_page': ITEMS_PER_PAGE})


@app.route('/api/saldo/<categoria>/agrupado', methods=['GET'])
@login_required
def saldo_agrupado(categoria):
    """Agrupa saldo por potência (Transformadores) ou tipo (Cobre/Alumínio)."""
    if categoria not in CATEGORIAS:
        return jsonify({'error': 'Categoria inválida'}), 400

    conn = get_db()
    campo = 'quantidade' if categoria in CATEGORIAS_POR_QUANTIDADE else 'peso_liquido'

    # Buscar todas entradas ativas com dados_json
    entradas = conn.execute(
        f"SELECT dados_json, COALESCE(SUM({campo}), 0) as total FROM movimentos "
        f"WHERE categoria = ? AND tipo = 'entrada' AND status = 'ativo' GROUP BY dados_json",
        (categoria,)
    ).fetchall()

    saidas = conn.execute(
        f"SELECT dados_json, COALESCE(SUM({campo}), 0) as total FROM movimentos "
        f"WHERE categoria = ? AND tipo = 'saida' AND status = 'ativo' GROUP BY dados_json",
        (categoria,)
    ).fetchall()

    devolucoes = conn.execute(
        f"SELECT dados_json, COALESCE(SUM({campo}), 0) as total FROM movimentos "
        f"WHERE categoria = ? AND tipo = 'devolucao' AND status = 'ativo' GROUP BY dados_json",
        (categoria,)
    ).fetchall()

    # Agrupar por chave descritiva (potência para trafos, tipo para cobre/aluminio)
    grupos = {}

    def get_grupo_key(dados_json_str):
        try:
            dados = json.loads(dados_json_str or '{}')
        except (json.JSONDecodeError, TypeError):
            dados = {}
        if categoria == 'Transformadores no Estado' or categoria == 'Caixa e Núcleo':
            pot = dados.get('potencia', '?')
            tipo_t = dados.get('tipo_transformador', '')
            label = f"{pot} kVA"
            if tipo_t:
                label += f" ({tipo_t})"
            return label, float(pot) if pot != '?' else 0
        elif categoria in ('Cobre', 'Alumínio'):
            return dados.get('tipo', 'Sem tipo'), 0
        elif categoria == 'Óleo':
            return dados.get('tipo_oleo', 'Sem tipo'), 0
        elif 'Bobinas' in categoria or 'Chapas' in categoria:
            espessura = dados.get('espessura', '?')
            tipo_aco = dados.get('tipo_aco', '')
            return f"{tipo_aco} {espessura}mm".strip(), 0
        return 'Outros', 0

    for row in entradas:
        key, sort_val = get_grupo_key(row['dados_json'])
        if key not in grupos:
            grupos[key] = {'label': key, 'entradas': 0, 'saidas': 0, 'devolucoes': 0, 'sort': sort_val}
        grupos[key]['entradas'] += row['total']

    for row in saidas:
        key, sort_val = get_grupo_key(row['dados_json'])
        if key not in grupos:
            grupos[key] = {'label': key, 'entradas': 0, 'saidas': 0, 'devolucoes': 0, 'sort': sort_val}
        grupos[key]['saidas'] += row['total']

    for row in devolucoes:
        key, sort_val = get_grupo_key(row['dados_json'])
        if key not in grupos:
            grupos[key] = {'label': key, 'entradas': 0, 'saidas': 0, 'devolucoes': 0, 'sort': sort_val}
        grupos[key]['devolucoes'] += row['total']

    resultado = []
    for key, g in grupos.items():
        saldo = g['entradas'] + g['devolucoes'] - g['saidas']
        resultado.append({
            'grupo': g['label'],
            'entradas': g['entradas'],
            'saidas': g['saidas'],
            'devolucoes': g['devolucoes'],
            'saldo': saldo,
            'sort': g['sort']
        })

    resultado.sort(key=lambda x: x['sort'])
    conn.close()

    unidade = 'L' if categoria == 'Óleo' else ('un' if categoria in CATEGORIAS_POR_QUANTIDADE else 'kg')
    return jsonify({'grupos': resultado, 'unidade': unidade})


# ── Histórico ──

@app.route('/api/historico', methods=['GET'])
@login_required
def historico():
    conn = get_db()
    page = request.args.get('page', 1, type=int)
    offset = (page - 1) * ITEMS_PER_PAGE

    filtros = ["1=1"]
    params = []

    for campo, param in [
        ('categoria', 'categoria'), ('tipo', 'tipo'), ('fornecedor', 'fornecedor'),
        ('cliente', 'cliente'), ('status_recebimento', 'status_recebimento'),
        ('localizacao', 'localizacao')
    ]:
        val = request.args.get(param)
        if val:
            filtros.append(f"{campo} = ?")
            params.append(val)

    oc = request.args.get('ordem_compra')
    if oc:
        filtros.append("(ordem_compra = ? OR ordem_compra_origem = ?)")
        params.extend([oc, oc])

    ov = request.args.get('ordem_venda')
    if ov:
        filtros.append("ordem_venda = ?")
        params.append(ov)

    nf = request.args.get('nota_fiscal')
    if nf:
        filtros.append("(nota_fiscal = ? OR nota_fiscal_devolucao = ?)")
        params.extend([nf, nf])

    operador_id = request.args.get('operador_id')
    if operador_id:
        filtros.append("usuario_id = ?")
        params.append(operador_id)

    data_de = request.args.get('data_de')
    if data_de:
        filtros.append("criado_em >= ?")
        params.append(data_de)

    data_ate = request.args.get('data_ate')
    if data_ate:
        filtros.append("criado_em <= ?")
        params.append(data_ate + ' 23:59:59')

    where = " AND ".join(filtros)
    total = conn.execute(f"SELECT COUNT(*) FROM movimentos WHERE {where}", params).fetchone()[0]

    items = conn.execute(f"""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE {where} ORDER BY m.criado_em DESC LIMIT ? OFFSET ?
    """, params + [ITEMS_PER_PAGE, offset]).fetchall()

    resultado = []
    for item in items:
        d = dict(item)
        d['dados_especificos'] = json.loads(d.get('dados_json') or '{}')
        d['fotos'] = json.loads(d.get('fotos_json') or '[]')
        if session.get('perfil') == 'operador':
            d.pop('valor_financeiro', None)
        resultado.append(d)

    conn.close()
    return jsonify({'items': resultado, 'total': total, 'page': page, 'per_page': ITEMS_PER_PAGE})


@app.route('/api/historico/<int:mov_id>', methods=['GET'])
@login_required
def historico_detalhe(mov_id):
    conn = get_db()
    item = conn.execute("""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id WHERE m.id = ?
    """, (mov_id,)).fetchone()
    conn.close()

    if not item:
        return jsonify({'error': 'Não encontrado'}), 404

    d = dict(item)
    d['dados_especificos'] = json.loads(d.get('dados_json') or '{}')
    d['fotos'] = json.loads(d.get('fotos_json') or '[]')
    if session.get('perfil') == 'operador':
        d.pop('valor_financeiro', None)
    return jsonify(d)


# ── Meus Registros ──

@app.route('/api/meus-registros', methods=['GET'])
@login_required
def meus_registros():
    conn = get_db()
    page = request.args.get('page', 1, type=int)
    offset = (page - 1) * ITEMS_PER_PAGE

    filtros = ["usuario_id = ?"]
    params = [session['user_id']]

    periodo = request.args.get('periodo', 'hoje')
    hoje = datetime.now().strftime('%Y-%m-%d')

    if periodo == 'hoje':
        filtros.append("DATE(criado_em) = ?")
        params.append(hoje)
    elif periodo == 'ontem':
        ontem = (datetime.now() - timedelta(days=1)).strftime('%Y-%m-%d')
        filtros.append("DATE(criado_em) = ?")
        params.append(ontem)
    elif periodo == 'semana':
        inicio = (datetime.now() - timedelta(days=datetime.now().weekday())).strftime('%Y-%m-%d')
        filtros.append("DATE(criado_em) >= ?")
        params.append(inicio)
    elif periodo == 'mes':
        inicio = datetime.now().strftime('%Y-%m-01')
        filtros.append("DATE(criado_em) >= ?")
        params.append(inicio)
    elif periodo == 'customizado':
        data_de = request.args.get('data_de')
        data_ate = request.args.get('data_ate')
        if data_de:
            filtros.append("criado_em >= ?")
            params.append(data_de)
        if data_ate:
            filtros.append("criado_em <= ?")
            params.append(data_ate + ' 23:59:59')

    where = " AND ".join(filtros)
    total = conn.execute(f"SELECT COUNT(*) FROM movimentos WHERE {where}", params).fetchone()[0]
    items = conn.execute(
        f"SELECT * FROM movimentos WHERE {where} ORDER BY criado_em DESC LIMIT ? OFFSET ?",
        params + [ITEMS_PER_PAGE, offset]
    ).fetchall()

    resultado = []
    for item in items:
        d = dict(item)
        d['dados_especificos'] = json.loads(d.get('dados_json') or '{}')
        d['fotos'] = json.loads(d.get('fotos_json') or '[]')
        if session.get('perfil') == 'operador':
            d.pop('valor_financeiro', None)
        resultado.append(d)

    conn.close()
    return jsonify({'items': resultado, 'total': total, 'page': page})


# ── Upload de Foto ──

@app.route('/api/upload-foto', methods=['POST'])
@login_required
def upload_foto():
    if 'foto' not in request.files:
        return jsonify({'error': 'Nenhuma foto enviada'}), 400

    foto = request.files['foto']
    if not foto.filename:
        return jsonify({'error': 'Arquivo vazio'}), 400

    img = Image.open(foto)
    max_width = 800
    if img.width > max_width:
        ratio = max_width / img.width
        img = img.resize((max_width, int(img.height * ratio)), Image.LANCZOS)

    filename = f"{uuid.uuid4().hex}.jpg"
    filepath = os.path.join(UPLOAD_DIR, filename)
    img.convert('RGB').save(filepath, 'JPEG', quality=85, optimize=True)

    return jsonify({'filename': filename, 'path': f'/uploads/{filename}'})


# ── Feedback ──

@app.route('/api/feedback', methods=['POST'])
@login_required
def enviar_feedback():
    data = request.json
    conn = get_db()
    conn.execute(
        "INSERT INTO feedbacks (nota, comentario, usuario_id) VALUES (?, ?, ?)",
        (data.get('nota'), data.get('comentario'), session['user_id'])
    )
    conn.commit()
    conn.close()
    return jsonify({'ok': True}), 201


@app.route('/api/feedback', methods=['GET'])
@gestor_required
def listar_feedbacks():
    conn = get_db()
    items = conn.execute("""
        SELECT f.*, u.nome as usuario_nome FROM feedbacks f
        LEFT JOIN usuarios u ON f.usuario_id = u.id ORDER BY f.criado_em DESC
    """).fetchall()
    conn.close()
    return jsonify([dict(i) for i in items])


# ── Notificações ──

@app.route('/api/notificacoes', methods=['GET'])
@login_required
def listar_notificacoes():
    conn = get_db()
    perfil = session['perfil']
    user_id = session['user_id']

    if perfil in ('gestor', 'diretor'):
        items = conn.execute("""
            SELECT * FROM notificacoes WHERE destinatario_id IS NULL OR destinatario_id = ?
            ORDER BY criado_em DESC LIMIT 100
        """, (user_id,)).fetchall()
    else:
        items = conn.execute("""
            SELECT * FROM notificacoes WHERE destinatario_id = ?
            ORDER BY criado_em DESC LIMIT 50
        """, (user_id,)).fetchall()

    conn.close()
    return jsonify([dict(i) for i in items])


@app.route('/api/notificacoes/marcar-lida', methods=['POST'])
@login_required
def marcar_notificacoes_lidas():
    data = request.json
    ids = data.get('ids', [])
    conn = get_db()
    perfil = session['perfil']

    for nid in ids:
        if perfil == 'gestor':
            conn.execute("UPDATE notificacoes SET lida_gestor = 1 WHERE id = ?", (nid,))
        elif perfil == 'diretor':
            conn.execute("UPDATE notificacoes SET lida_diretor = 1 WHERE id = ?", (nid,))
        else:
            conn.execute("UPDATE notificacoes SET lida = 1 WHERE id = ? AND destinatario_id = ?", (nid, session['user_id']))

    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@app.route('/api/notificacoes/resumo', methods=['GET'])
@gestor_required
def resumo_notificacoes():
    conn = get_db()
    hoje = datetime.now().strftime('%Y-%m-%d')
    perfil = session['perfil']
    campo_lida = 'lida_diretor' if perfil == 'diretor' else 'lida_gestor'

    nao_lidas = conn.execute(
        f"SELECT COUNT(*) FROM notificacoes WHERE {campo_lida} = 0 AND destinatario_id IS NULL"
    ).fetchone()[0]

    pessoais = conn.execute(
        "SELECT COUNT(*) FROM notificacoes WHERE destinatario_id = ? AND lida = 0",
        (session['user_id'],)
    ).fetchone()[0]

    entradas_hoje = conn.execute(
        "SELECT COUNT(*) FROM movimentos WHERE tipo = 'entrada' AND DATE(criado_em) = ?", (hoje,)
    ).fetchone()[0]

    saidas_hoje = conn.execute(
        "SELECT COUNT(*) FROM movimentos WHERE tipo = 'saida' AND DATE(criado_em) = ?", (hoje,)
    ).fetchone()[0]

    devolucoes_hoje = conn.execute(
        "SELECT COUNT(*) FROM movimentos WHERE tipo = 'devolucao' AND DATE(criado_em) = ?", (hoje,)
    ).fetchone()[0]

    conn.close()
    return jsonify({
        'nao_lidas': nao_lidas + pessoais,
        'entradas_hoje': entradas_hoje,
        'saidas_hoje': saidas_hoje,
        'devolucoes_hoje': devolucoes_hoje
    })


@app.route('/api/notificacoes/contagem', methods=['GET'])
@login_required
def contagem_notificacoes():
    conn = get_db()
    perfil = session['perfil']
    user_id = session['user_id']

    if perfil == 'diretor':
        count = conn.execute("SELECT COUNT(*) FROM notificacoes WHERE lida_diretor = 0 AND destinatario_id IS NULL").fetchone()[0]
    elif perfil == 'gestor':
        count = conn.execute("SELECT COUNT(*) FROM notificacoes WHERE lida_gestor = 0 AND destinatario_id IS NULL").fetchone()[0]
    else:
        count = 0

    pessoais = conn.execute(
        "SELECT COUNT(*) FROM notificacoes WHERE destinatario_id = ? AND lida = 0", (user_id,)
    ).fetchone()[0]

    conn.close()
    return jsonify({'count': count + pessoais})


# ── Solicitações (edição/estorno) ──

@app.route('/api/solicitacao', methods=['POST'])
@login_required
def criar_solicitacao():
    data = request.json
    conn = get_db()

    mov = conn.execute("SELECT * FROM movimentos WHERE id = ?", (data.get('movimento_id'),)).fetchone()
    if not mov:
        conn.close()
        return jsonify({'error': 'Movimento não encontrado'}), 404

    conn.execute("""
        INSERT INTO solicitacoes (movimento_id, tipo, motivo, dados_novos_json, solicitante_id)
        VALUES (?, ?, ?, ?, ?)
    """, (
        data['movimento_id'], data['tipo'], data['motivo'],
        json.dumps(data.get('dados_novos', {})) if data['tipo'] == 'edicao' else None,
        session['user_id']
    ))

    sol_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    tipo_label = 'edição' if data['tipo'] == 'edicao' else 'estorno'
    criar_notificacao(conn, 'solicitacao', f"Solicitação de {tipo_label} por {session['nome']} — Mov #{mov['id']}", mov['id'])

    conn.commit()
    conn.close()
    return jsonify({'id': sol_id}), 201


@app.route('/api/solicitacoes', methods=['GET'])
@gestor_required
def listar_solicitacoes():
    conn = get_db()
    status_filtro = request.args.get('status', 'pendente')
    items = conn.execute("""
        SELECT s.*, u.nome as solicitante_nome, m.categoria, m.tipo as mov_tipo
        FROM solicitacoes s
        LEFT JOIN usuarios u ON s.solicitante_id = u.id
        LEFT JOIN movimentos m ON s.movimento_id = m.id
        WHERE s.status = ? ORDER BY s.criado_em DESC
    """, (status_filtro,)).fetchall()
    conn.close()
    return jsonify([dict(i) for i in items])


@app.route('/api/solicitacao/<int:sol_id>', methods=['PUT'])
@gestor_required
def resolver_solicitacao(sol_id):
    data = request.json
    acao = data.get('acao')
    if acao not in ('aprovado', 'rejeitado'):
        return jsonify({'error': 'Ação inválida'}), 400

    conn = get_db()
    sol = conn.execute("SELECT * FROM solicitacoes WHERE id = ?", (sol_id,)).fetchone()
    if not sol:
        conn.close()
        return jsonify({'error': 'Solicitação não encontrada'}), 404

    conn.execute(
        "UPDATE solicitacoes SET status = ?, aprovador_id = ?, resolvido_em = CURRENT_TIMESTAMP WHERE id = ?",
        (acao, session['user_id'], sol_id)
    )

    if acao == 'aprovado':
        mov = conn.execute("SELECT * FROM movimentos WHERE id = ?", (sol['movimento_id'],)).fetchone()
        if sol['tipo'] == 'estorno' and mov:
            conn.execute("UPDATE movimentos SET status = 'estornado' WHERE id = ?", (sol['movimento_id'],))
            criar_notificacao(conn, 'alteracao', f"Estorno aprovado: Mov #{mov['id']} por {session['nome']}", mov['id'])
        elif sol['tipo'] == 'edicao' and mov and sol['dados_novos_json']:
            novos = json.loads(sol['dados_novos_json'])
            campos_atualizaveis = ['ordem_compra', 'ordem_venda', 'fornecedor', 'cliente',
                                   'quantidade', 'peso_bruto', 'peso_liquido', 'observacoes', 'localizacao']
            sets = []
            vals = []
            for campo in campos_atualizaveis:
                if campo in novos:
                    sets.append(f"{campo} = ?")
                    vals.append(novos[campo])
            if sets:
                vals.append(sol['movimento_id'])
                conn.execute(f"UPDATE movimentos SET {', '.join(sets)} WHERE id = ?", vals)
            criar_notificacao(conn, 'alteracao', f"Edição aprovada: Mov #{mov['id']} por {session['nome']}", mov['id'])

    resultado_label = 'aprovada' if acao == 'aprovado' else 'rejeitada'
    tipo_label = 'edição' if sol['tipo'] == 'edicao' else 'estorno'
    criar_notificacao(
        conn, 'aprovacao',
        f"Sua solicitação de {tipo_label} foi {resultado_label}",
        sol['movimento_id'], 'normal', sol['solicitante_id']
    )

    conn.commit()
    conn.close()
    return jsonify({'ok': True})


# ── Solicitações de estoque negativo ──

@app.route('/api/solicitacao-negativo', methods=['POST'])
@login_required
def solicitar_negativo():
    data = request.json
    conn = get_db()
    conn.execute("""
        INSERT INTO solicitacoes_negativo (movimento_pendente_json, saldo_atual, quantidade_solicitada, categoria, solicitante_id)
        VALUES (?, ?, ?, ?, ?)
    """, (
        json.dumps(data.get('movimento_pendente', {})),
        data.get('saldo_atual'), data.get('quantidade_solicitada'),
        data.get('categoria'), session['user_id']
    ))
    criar_notificacao(conn, 'solicitacao',
        f"Solicitação de estoque negativo: {data.get('categoria')} por {session['nome']}",
        prioridade='alta')
    conn.commit()
    conn.close()
    return jsonify({'ok': True}), 201


@app.route('/api/solicitacoes-negativo', methods=['GET'])
@gestor_required
def listar_negativo():
    conn = get_db()
    items = conn.execute("""
        SELECT sn.*, u.nome as solicitante_nome FROM solicitacoes_negativo sn
        LEFT JOIN usuarios u ON sn.solicitante_id = u.id
        WHERE sn.status = 'pendente' ORDER BY sn.criado_em DESC
    """).fetchall()
    conn.close()
    return jsonify([dict(i) for i in items])


@app.route('/api/solicitacao-negativo/<int:sol_id>', methods=['PUT'])
@gestor_required
def resolver_negativo(sol_id):
    data = request.json
    acao = data.get('acao')
    if acao not in ('aprovado', 'rejeitado'):
        return jsonify({'error': 'Ação inválida'}), 400

    conn = get_db()
    sol = conn.execute("SELECT * FROM solicitacoes_negativo WHERE id = ?", (sol_id,)).fetchone()
    if not sol:
        conn.close()
        return jsonify({'error': 'Não encontrada'}), 404

    conn.execute(
        "UPDATE solicitacoes_negativo SET status = ?, aprovador_id = ?, resolvido_em = CURRENT_TIMESTAMP WHERE id = ?",
        (acao, session['user_id'], sol_id)
    )

    resultado_label = 'aprovada' if acao == 'aprovado' else 'rejeitada'
    criar_notificacao(
        conn, 'aprovacao',
        f"Solicitação de estoque negativo {resultado_label}",
        destinatario_id=sol['solicitante_id']
    )

    conn.commit()
    conn.close()
    return jsonify({'ok': True, 'acao': acao})


# ── Busca ──

@app.route('/api/busca/<int:numero>', methods=['GET'])
@login_required
def busca_sequencial(numero):
    conn = get_db()
    item = conn.execute("""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE m.numero_sequencial = ?
    """, (numero,)).fetchone()
    conn.close()

    if not item:
        return jsonify({'error': 'Não encontrado'}), 404

    d = dict(item)
    d['dados_especificos'] = json.loads(d.get('dados_json') or '{}')
    d['fotos'] = json.loads(d.get('fotos_json') or '[]')
    if session.get('perfil') == 'operador':
        d.pop('valor_financeiro', None)
    return jsonify(d)


@app.route('/api/busca-geral', methods=['GET'])
@login_required
def busca_geral():
    q = request.args.get('q', '').strip()
    if not q:
        return jsonify({'error': 'Termo de busca vazio'}), 400

    conn = get_db()
    items = conn.execute("""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE m.numero_sequencial = ?
           OR m.ordem_compra LIKE ?
           OR m.ordem_compra_origem LIKE ?
           OR m.ordem_venda LIKE ?
           OR m.nota_fiscal LIKE ?
           OR m.nota_fiscal_devolucao LIKE ?
        ORDER BY m.criado_em DESC LIMIT 50
    """, (
        int(q) if q.isdigit() else -1,
        f"%{q}%", f"%{q}%", f"%{q}%", f"%{q}%", f"%{q}%"
    )).fetchall()

    resultado = []
    for item in items:
        d = dict(item)
        d['dados_especificos'] = json.loads(d.get('dados_json') or '{}')
        d['fotos'] = json.loads(d.get('fotos_json') or '[]')
        if session.get('perfil') == 'operador':
            d.pop('valor_financeiro', None)
        resultado.append(d)

    conn.close()
    return jsonify(resultado)


@app.route('/api/scan-qrcode', methods=['POST'])
@login_required
def scan_qrcode():
    data = request.json
    numero = data.get('numero_sequencial')
    if not numero:
        return jsonify({'error': 'Número sequencial não informado'}), 400

    conn = get_db()
    item = conn.execute("""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE m.numero_sequencial = ? AND m.tipo = 'entrada'
    """, (numero,)).fetchone()
    conn.close()

    if not item:
        return jsonify({'error': 'Item não encontrado'}), 404

    d = dict(item)
    d['dados_especificos'] = json.loads(d.get('dados_json') or '{}')
    d['fotos'] = json.loads(d.get('fotos_json') or '[]')
    return jsonify(d)


# ── QR Code image ──

@app.route('/api/qrcode/<int:numero>', methods=['GET'])
@login_required
def gerar_qrcode(numero):
    qr = qrcode.QRCode(version=1, box_size=10, border=2)
    qr.add_data(str(numero))
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    buf.seek(0)
    return send_file(buf, mimetype='image/png')


# ── Localização ──

@app.route('/api/movimento/<int:mov_id>/localizacao', methods=['PUT'])
@login_required
def alterar_localizacao(mov_id):
    data = request.json
    conn = get_db()
    mov = conn.execute("SELECT localizacao FROM movimentos WHERE id = ?", (mov_id,)).fetchone()
    if not mov:
        conn.close()
        return jsonify({'error': 'Não encontrado'}), 404

    conn.execute("UPDATE movimentos SET localizacao = ? WHERE id = ?", (data.get('localizacao'), mov_id))
    conn.execute("""
        INSERT INTO log_localizacao (movimento_id, localizacao_anterior, localizacao_nova, usuario_id)
        VALUES (?, ?, ?, ?)
    """, (mov_id, mov['localizacao'], data.get('localizacao'), session['user_id']))

    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@app.route('/api/log-localizacao/<int:mov_id>', methods=['GET'])
@login_required
def log_localizacao(mov_id):
    conn = get_db()
    logs = conn.execute("""
        SELECT l.*, u.nome as usuario_nome FROM log_localizacao l
        LEFT JOIN usuarios u ON l.usuario_id = u.id
        WHERE l.movimento_id = ? ORDER BY l.criado_em DESC
    """, (mov_id,)).fetchall()
    conn.close()
    return jsonify([dict(l) for l in logs])


# ── Valor financeiro ──

@app.route('/api/movimento/<int:mov_id>/valor', methods=['PUT'])
@gestor_required
def atualizar_valor(mov_id):
    data = request.json
    conn = get_db()
    conn.execute("UPDATE movimentos SET valor_financeiro = ? WHERE id = ?", (data.get('valor'), mov_id))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


# ── Conferência ──

@app.route('/api/conferencia', methods=['POST'])
@gestor_required
def salvar_conferencia():
    data = request.json
    conn = get_db()
    conn.execute(
        "INSERT INTO conferencias (categoria, usuario_id, resultado_json) VALUES (?, ?, ?)",
        (data['categoria'], session['user_id'], json.dumps(data['resultado']))
    )
    conn.commit()
    conn.close()
    return jsonify({'ok': True}), 201


@app.route('/api/conferencia', methods=['GET'])
@gestor_required
def listar_conferencias():
    conn = get_db()
    items = conn.execute("""
        SELECT c.*, u.nome as usuario_nome FROM conferencias c
        LEFT JOIN usuarios u ON c.usuario_id = u.id ORDER BY c.criado_em DESC
    """).fetchall()
    conn.close()
    resultado = []
    for i in items:
        d = dict(i)
        d['resultado'] = json.loads(d.get('resultado_json') or '{}')
        resultado.append(d)
    return jsonify(resultado)


# ── Divergências ──

@app.route('/api/divergencias', methods=['GET'])
@gestor_required
def listar_divergencias():
    conn = get_db()
    items = conn.execute("""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE m.status_recebimento = 'com_divergencia' AND m.status = 'ativo'
        ORDER BY m.criado_em DESC
    """).fetchall()
    conn.close()
    resultado = []
    for item in items:
        d = dict(item)
        d['dados_especificos'] = json.loads(d.get('dados_json') or '{}')
        d['fotos'] = json.loads(d.get('fotos_json') or '[]')
        resultado.append(d)
    return jsonify(resultado)


# ── Usuários ──

@app.route('/api/usuarios', methods=['GET'])
@gestor_required
def listar_usuarios():
    conn = get_db()
    if session['perfil'] == 'gestor':
        items = conn.execute("SELECT id, nome, usuario, perfil, ativo, criado_em FROM usuarios WHERE perfil = 'operador' ORDER BY nome").fetchall()
    else:
        items = conn.execute("SELECT id, nome, usuario, perfil, ativo, criado_em FROM usuarios ORDER BY nome").fetchall()
    conn.close()
    return jsonify([dict(i) for i in items])


@app.route('/api/usuarios', methods=['POST'])
@gestor_required
def criar_usuario():
    data = request.json
    perfil = data.get('perfil', 'operador')

    if session['perfil'] == 'gestor' and perfil != 'operador':
        return jsonify({'error': 'Gestor só pode criar operadores'}), 403

    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO usuarios (nome, usuario, senha_hash, perfil, senha_temporaria) VALUES (?, ?, ?, ?, 1)",
            (data['nome'], data['usuario'], generate_password_hash(data['senha'], method='pbkdf2:sha256'), perfil)
        )
        conn.commit()
    except Exception:
        conn.close()
        return jsonify({'error': 'Usuário já existe'}), 409
    conn.close()
    return jsonify({'ok': True}), 201


@app.route('/api/usuarios/<int:uid>', methods=['PUT'])
@gestor_required
def editar_usuario(uid):
    data = request.json
    conn = get_db()
    user = conn.execute("SELECT perfil FROM usuarios WHERE id = ?", (uid,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Não encontrado'}), 404

    if session['perfil'] == 'gestor' and user['perfil'] != 'operador':
        conn.close()
        return jsonify({'error': 'Sem permissão'}), 403

    conn.execute("UPDATE usuarios SET nome = ?, perfil = ? WHERE id = ?",
                 (data.get('nome'), data.get('perfil', user['perfil']), uid))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@app.route('/api/usuarios/<int:uid>/status', methods=['PUT'])
@gestor_required
def toggle_usuario(uid):
    data = request.json
    conn = get_db()
    user = conn.execute("SELECT perfil FROM usuarios WHERE id = ?", (uid,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Não encontrado'}), 404

    if session['perfil'] == 'gestor' and user['perfil'] != 'operador':
        conn.close()
        return jsonify({'error': 'Sem permissão'}), 403

    conn.execute("UPDATE usuarios SET ativo = ? WHERE id = ?", (data.get('ativo', 1), uid))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@app.route('/api/usuario/reset-senha', methods=['POST'])
@gestor_required
def reset_senha():
    data = request.json
    uid = data.get('usuario_id')
    conn = get_db()
    user = conn.execute("SELECT perfil FROM usuarios WHERE id = ?", (uid,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Não encontrado'}), 404

    if session['perfil'] == 'gestor' and user['perfil'] != 'operador':
        conn.close()
        return jsonify({'error': 'Gestor só pode resetar senha de operadores'}), 403

    if user['perfil'] == 'diretor' and session['perfil'] != 'diretor':
        conn.close()
        return jsonify({'error': 'Apenas outro diretor pode resetar senha de diretor'}), 403

    nova_senha = data.get('nova_senha', 'temp1234')
    conn.execute(
        "UPDATE usuarios SET senha_hash = ?, senha_temporaria = 1 WHERE id = ?",
        (generate_password_hash(nova_senha, method='pbkdf2:sha256'), uid)
    )
    conn.commit()
    conn.close()
    return jsonify({'ok': True, 'senha_temporaria': nova_senha})


# ── Rascunhos ──

@app.route('/api/rascunho', methods=['POST'])
@login_required
def salvar_rascunho():
    data = request.json
    conn = get_db()

    existing = conn.execute(
        "SELECT id FROM rascunhos WHERE usuario_id = ? AND tipo = ? AND categoria = ?",
        (session['user_id'], data.get('tipo'), data.get('categoria'))
    ).fetchone()

    if existing:
        conn.execute(
            "UPDATE rascunhos SET dados_json = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?",
            (json.dumps(data.get('dados', {})), existing['id'])
        )
    else:
        conn.execute(
            "INSERT INTO rascunhos (usuario_id, tipo, categoria, dados_json) VALUES (?, ?, ?, ?)",
            (session['user_id'], data.get('tipo'), data.get('categoria'), json.dumps(data.get('dados', {})))
        )

    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@app.route('/api/rascunho', methods=['GET'])
@login_required
def recuperar_rascunho():
    conn = get_db()
    items = conn.execute(
        "SELECT * FROM rascunhos WHERE usuario_id = ? ORDER BY atualizado_em DESC",
        (session['user_id'],)
    ).fetchall()
    conn.close()

    resultado = []
    for i in items:
        d = dict(i)
        d['dados'] = json.loads(d.get('dados_json') or '{}')
        resultado.append(d)
    return jsonify(resultado)


@app.route('/api/rascunho/<int:rid>', methods=['DELETE'])
@login_required
def descartar_rascunho(rid):
    conn = get_db()
    conn.execute("DELETE FROM rascunhos WHERE id = ? AND usuario_id = ?", (rid, session['user_id']))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


# ── Dashboard ──

@app.route('/api/dashboard', methods=['GET'])
@gestor_required
def dashboard():
    conn = get_db()
    periodo = request.args.get('periodo', 'mes')
    hoje = datetime.now()

    if periodo == 'hoje':
        data_inicio = hoje.strftime('%Y-%m-%d')
    elif periodo == 'semana':
        data_inicio = (hoje - timedelta(days=7)).strftime('%Y-%m-%d')
    elif periodo == 'mes':
        data_inicio = (hoje - timedelta(days=30)).strftime('%Y-%m-%d')
    elif periodo == 'trimestre':
        data_inicio = (hoje - timedelta(days=90)).strftime('%Y-%m-%d')
    else:
        data_inicio = request.args.get('data_de', (hoje - timedelta(days=30)).strftime('%Y-%m-%d'))

    data_fim = request.args.get('data_ate', hoje.strftime('%Y-%m-%d'))

    entradas = conn.execute(
        "SELECT COUNT(*) FROM movimentos WHERE tipo = 'entrada' AND DATE(criado_em) BETWEEN ? AND ? AND status = 'ativo'",
        (data_inicio, data_fim)
    ).fetchone()[0]

    saidas = conn.execute(
        "SELECT COUNT(*) FROM movimentos WHERE tipo = 'saida' AND DATE(criado_em) BETWEEN ? AND ? AND status = 'ativo'",
        (data_inicio, data_fim)
    ).fetchone()[0]

    devolucoes = conn.execute(
        "SELECT COUNT(*) FROM movimentos WHERE tipo = 'devolucao' AND DATE(criado_em) BETWEEN ? AND ? AND status = 'ativo'",
        (data_inicio, data_fim)
    ).fetchone()[0]

    saldo_categorias = []
    for cat in CATEGORIAS:
        saldo = calcular_saldo(conn, cat)
        valor_total = conn.execute(
            "SELECT COALESCE(SUM(valor_financeiro), 0) FROM movimentos WHERE categoria = ? AND tipo = 'entrada' AND status = 'ativo' AND valor_financeiro IS NOT NULL",
            (cat,)
        ).fetchone()[0]
        unidade = 'L' if cat == 'Óleo' else ('un' if cat in CATEGORIAS_POR_QUANTIDADE else 'kg')
        saldo_categorias.append({'categoria': cat, 'saldo': saldo, 'unidade': unidade, 'valor_total': valor_total})

    sem_valor = conn.execute(
        "SELECT COUNT(*) FROM movimentos WHERE valor_financeiro IS NULL AND status = 'ativo'"
    ).fetchone()[0]

    divergencias_pendentes = conn.execute(
        "SELECT COUNT(*) FROM movimentos WHERE status_recebimento = 'com_divergencia' AND status = 'ativo'"
    ).fetchone()[0]

    solicitacoes_pendentes = conn.execute(
        "SELECT COUNT(*) FROM solicitacoes WHERE status = 'pendente'"
    ).fetchone()[0]

    solicitacoes_neg_pendentes = conn.execute(
        "SELECT COUNT(*) FROM solicitacoes_negativo WHERE status = 'pendente'"
    ).fetchone()[0]

    ultimas = conn.execute("""
        SELECT m.id, m.tipo, m.categoria, m.quantidade, m.peso_liquido, m.criado_em, u.nome as operador
        FROM movimentos m LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE m.status = 'ativo' ORDER BY m.criado_em DESC LIMIT 10
    """).fetchall()

    conn.close()

    return jsonify({
        'periodo': {'inicio': data_inicio, 'fim': data_fim},
        'entradas': entradas,
        'saidas': saidas,
        'devolucoes': devolucoes,
        'saldo_categorias': saldo_categorias,
        'sem_valor_financeiro': sem_valor,
        'divergencias_pendentes': divergencias_pendentes,
        'solicitacoes_pendentes': solicitacoes_pendentes,
        'solicitacoes_negativo_pendentes': solicitacoes_neg_pendentes,
        'ultimas_movimentacoes': [dict(u) for u in ultimas]
    })


# ── Relatórios ──

@app.route('/api/relatorio/fornecedor', methods=['GET'])
@gestor_required
def relatorio_fornecedor():
    conn = get_db()
    items = conn.execute("""
        SELECT fornecedor, categoria, COUNT(*) as total_entregas,
               COALESCE(SUM(peso_liquido), 0) as total_peso,
               COALESCE(SUM(quantidade), 0) as total_quantidade
        FROM movimentos WHERE tipo = 'entrada' AND status = 'ativo' AND fornecedor IS NOT NULL
        GROUP BY fornecedor, categoria ORDER BY total_entregas DESC
    """).fetchall()
    conn.close()
    return jsonify([dict(i) for i in items])


@app.route('/api/relatorio/cliente', methods=['GET'])
@gestor_required
def relatorio_cliente():
    conn = get_db()
    items = conn.execute("""
        SELECT cliente, categoria, COUNT(*) as total_saidas,
               COALESCE(SUM(peso_liquido), 0) as total_peso,
               COALESCE(SUM(quantidade), 0) as total_quantidade
        FROM movimentos WHERE tipo = 'saida' AND status = 'ativo' AND cliente IS NOT NULL
        GROUP BY cliente, categoria ORDER BY total_saidas DESC
    """).fetchall()
    conn.close()
    return jsonify([dict(i) for i in items])


@app.route('/api/relatorio/permanencia', methods=['GET'])
@gestor_required
def relatorio_permanencia():
    conn = get_db()
    items = conn.execute("""
        SELECT e.categoria,
               AVG(JULIANDAY(s.criado_em) - JULIANDAY(e.criado_em)) as dias_medio
        FROM movimentos e
        INNER JOIN movimentos s ON s.ordem_compra_origem = e.ordem_compra AND s.categoria = e.categoria
        WHERE e.tipo = 'entrada' AND s.tipo IN ('saida', 'devolucao')
        AND e.status = 'ativo' AND s.status = 'ativo'
        GROUP BY e.categoria
    """).fetchall()
    conn.close()
    return jsonify([{'categoria': i['categoria'], 'dias_medio': round(i['dias_medio'] or 0, 1)} for i in items])


# ── Exportação ──

@app.route('/api/exportar/historico', methods=['GET'])
@gestor_required
def exportar_historico():
    formato = request.args.get('formato', 'xlsx')
    conn = get_db()

    filtros = ["status = 'ativo'"]
    params = []

    for campo, param in [('categoria', 'categoria'), ('fornecedor', 'fornecedor'),
                          ('cliente', 'cliente'), ('tipo', 'tipo')]:
        val = request.args.get(param)
        if val:
            filtros.append(f"{campo} = ?")
            params.append(val)

    operador_id = request.args.get('operador_id')
    if operador_id:
        filtros.append("usuario_id = ?")
        params.append(operador_id)

    data_de = request.args.get('data_de')
    if data_de:
        filtros.append("criado_em >= ?")
        params.append(data_de)

    data_ate = request.args.get('data_ate')
    if data_ate:
        filtros.append("criado_em <= ?")
        params.append(data_ate + ' 23:59:59')

    where = " AND ".join(filtros)
    items = conn.execute(f"""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE {where} ORDER BY m.criado_em DESC
    """, params).fetchall()
    conn.close()

    if formato == 'xlsx':
        return _exportar_xlsx([dict(i) for i in items], 'historico')
    else:
        return _exportar_pdf([dict(i) for i in items], 'Histórico de Movimentações')


@app.route('/api/exportar/saldo', methods=['GET'])
@gestor_required
def exportar_saldo():
    formato = request.args.get('formato', 'xlsx')
    conn = get_db()
    dados = []
    for cat in CATEGORIAS:
        saldo = calcular_saldo(conn, cat)
        unidade = 'L' if cat == 'Óleo' else ('un' if cat in CATEGORIAS_POR_QUANTIDADE else 'kg')
        dados.append({'categoria': cat, 'saldo': saldo, 'unidade': unidade})
    conn.close()

    if formato == 'xlsx':
        return _exportar_xlsx(dados, 'saldo')
    else:
        return _exportar_pdf(dados, 'Saldo Atual do Estoque')


@app.route('/api/exportar/conferencia', methods=['GET'])
@gestor_required
def exportar_conferencia():
    formato = request.args.get('formato', 'xlsx')
    conn = get_db()
    items = conn.execute("""
        SELECT c.*, u.nome as usuario_nome FROM conferencias c
        LEFT JOIN usuarios u ON c.usuario_id = u.id ORDER BY c.criado_em DESC
    """).fetchall()
    conn.close()
    dados = [dict(i) for i in items]

    if formato == 'xlsx':
        return _exportar_xlsx(dados, 'conferencia')
    else:
        return _exportar_pdf(dados, 'Relatório de Conferência')


@app.route('/api/exportar/devolucoes', methods=['GET'])
@gestor_required
def exportar_devolucoes():
    formato = request.args.get('formato', 'xlsx')
    conn = get_db()

    filtros = ["tipo = 'devolucao'", "status = 'ativo'"]
    params = []

    fornecedor = request.args.get('fornecedor')
    if fornecedor:
        filtros.append("fornecedor = ?")
        params.append(fornecedor)

    data_de = request.args.get('data_de')
    if data_de:
        filtros.append("criado_em >= ?")
        params.append(data_de)

    data_ate = request.args.get('data_ate')
    if data_ate:
        filtros.append("criado_em <= ?")
        params.append(data_ate + ' 23:59:59')

    where = " AND ".join(filtros)
    items = conn.execute(f"""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE {where} ORDER BY m.criado_em DESC
    """, params).fetchall()
    conn.close()

    if formato == 'xlsx':
        return _exportar_xlsx([dict(i) for i in items], 'devolucoes')
    else:
        return _exportar_pdf([dict(i) for i in items], 'Relatório de Devoluções')


@app.route('/api/exportar/divergencias', methods=['GET'])
@gestor_required
def exportar_divergencias():
    formato = request.args.get('formato', 'xlsx')
    conn = get_db()

    filtros = ["status_recebimento = 'com_divergencia'", "status = 'ativo'"]
    params = []

    fornecedor = request.args.get('fornecedor')
    if fornecedor:
        filtros.append("fornecedor = ?")
        params.append(fornecedor)

    data_de = request.args.get('data_de')
    if data_de:
        filtros.append("criado_em >= ?")
        params.append(data_de)

    data_ate = request.args.get('data_ate')
    if data_ate:
        filtros.append("criado_em <= ?")
        params.append(data_ate + ' 23:59:59')

    where = " AND ".join(filtros)
    items = conn.execute(f"""
        SELECT m.*, u.nome as operador_nome FROM movimentos m
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE {where} ORDER BY m.criado_em DESC
    """, params).fetchall()
    conn.close()

    if formato == 'xlsx':
        return _exportar_xlsx([dict(i) for i in items], 'divergencias')
    else:
        return _exportar_pdf([dict(i) for i in items], 'Relatório de Divergências')


def _exportar_xlsx(dados, nome):
    from openpyxl import Workbook
    from openpyxl.styles import Font, Alignment, PatternFill

    wb = Workbook()
    ws = wb.active
    ws.title = nome.capitalize()

    if not dados:
        ws.append(['Nenhum dado encontrado'])
    else:
        headers = list(dados[0].keys())
        header_fill = PatternFill(start_color='1a1a2e', end_color='1a1a2e', fill_type='solid')
        header_font = Font(color='FFFFFF', bold=True)

        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal='center')

        for row_idx, row_data in enumerate(dados, 2):
            for col_idx, header in enumerate(headers, 1):
                ws.cell(row=row_idx, column=col_idx, value=row_data.get(header, ''))

        for col in ws.columns:
            max_length = max(len(str(cell.value or '')) for cell in col)
            ws.column_dimensions[col[0].column_letter].width = min(max_length + 2, 50)

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return send_file(buf, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                     as_attachment=True, download_name=f'{nome}_{datetime.now().strftime("%Y%m%d")}.xlsx')


def _exportar_pdf(dados, titulo):
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4))
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph(f"<b>Estoque ABMT</b> — {titulo}", styles['Title']))
    elements.append(Paragraph(f"Gerado em: {datetime.now().strftime('%d/%m/%Y %H:%M')}", styles['Normal']))
    elements.append(Spacer(1, 20))

    if not dados:
        elements.append(Paragraph("Nenhum dado encontrado.", styles['Normal']))
    else:
        headers = list(dados[0].keys())[:10]
        table_data = [headers]
        for row in dados[:500]:
            table_data.append([str(row.get(h, ''))[:40] for h in headers])

        t = Table(table_data, repeatRows=1)
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1a1a2e')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTSIZE', (0, 0), (-1, -1), 7),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f0f0f0')]),
        ]))
        elements.append(t)

    doc.build(elements)
    buf.seek(0)
    return send_file(buf, mimetype='application/pdf',
                     as_attachment=True, download_name=f'{titulo.lower().replace(" ", "_")}_{datetime.now().strftime("%Y%m%d")}.pdf')


# ── Backup ──

@app.route('/api/backup', methods=['POST'])
@gestor_required
def trigger_backup():
    path = fazer_backup()
    if path:
        return jsonify({'ok': True, 'path': path})
    return jsonify({'error': 'Falha ao criar backup'}), 500


# ── Verificar OC/OV existente ──

@app.route('/api/verificar-oc', methods=['GET'])
@login_required
def verificar_oc():
    oc = request.args.get('oc', '').strip()
    categoria = request.args.get('categoria', '')
    if not oc:
        return jsonify({'existe': False})

    conn = get_db()
    registros = conn.execute("""
        SELECT id, tipo, categoria, quantidade, peso_liquido, criado_em
        FROM movimentos WHERE ordem_compra = ? AND categoria = ? AND tipo = 'entrada' AND status = 'ativo'
        ORDER BY criado_em DESC
    """, (oc, categoria)).fetchall()
    conn.close()

    if registros:
        return jsonify({'existe': True, 'registros': [dict(r) for r in registros]})
    return jsonify({'existe': False})


@app.route('/api/verificar-ov', methods=['GET'])
@login_required
def verificar_ov():
    ov = request.args.get('ov', '').strip()
    categoria = request.args.get('categoria', '')
    if not ov:
        return jsonify({'existe': False})

    conn = get_db()
    registros = conn.execute("""
        SELECT id, tipo, categoria, quantidade, peso_liquido, criado_em
        FROM movimentos WHERE ordem_venda = ? AND categoria = ? AND tipo = 'saida' AND status = 'ativo'
        ORDER BY criado_em DESC
    """, (ov, categoria)).fetchall()
    conn.close()

    if registros:
        return jsonify({'existe': True, 'registros': [dict(r) for r in registros]})
    return jsonify({'existe': False})


# ── OCs com saldo disponível ──

@app.route('/api/ocs-disponiveis', methods=['GET'])
@login_required
def ocs_disponiveis():
    categoria = request.args.get('categoria', '')
    if categoria not in CATEGORIAS:
        return jsonify([])

    conn = get_db()
    ocs = conn.execute("""
        SELECT DISTINCT ordem_compra, fornecedor FROM movimentos
        WHERE categoria = ? AND tipo = 'entrada' AND status = 'ativo' AND ordem_compra IS NOT NULL
        ORDER BY criado_em DESC
    """, (categoria,)).fetchall()

    resultado = []
    for oc in ocs:
        saldo = calcular_saldo_por_oc(conn, categoria, oc['ordem_compra'])
        if saldo > 0:
            unidade = 'L' if categoria == 'Óleo' else ('un' if categoria in CATEGORIAS_POR_QUANTIDADE else 'kg')
            resultado.append({
                'ordem_compra': oc['ordem_compra'],
                'fornecedor': oc['fornecedor'],
                'saldo': saldo,
                'unidade': unidade
            })

    conn.close()
    return jsonify(resultado)


# ── Startup ──

init_db()

if __name__ == '__main__':
    print("\n  Estoque ABMT rodando em http://localhost:5000\n")
    app.run(debug=True, host='0.0.0.0', port=5000)
