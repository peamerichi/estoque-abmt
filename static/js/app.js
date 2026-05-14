const App = {
    usuario: null,
    telaAtual: 'login',
    historicoPagina: 1,
    historicoTelaAnterior: 'historico',
    qrScanner: null,

    async init() {
        document.getElementById('form-login').addEventListener('submit', e => { e.preventDefault(); App.login(); });
        document.getElementById('form-trocar-senha').addEventListener('submit', e => { e.preventDefault(); App.trocarSenha(); });
        document.getElementById('form-usuario')?.addEventListener('submit', e => { e.preventDefault(); App.salvarUsuario(); });

        document.querySelectorAll('.btn-periodo').forEach(btn => {
            btn.addEventListener('click', function () {
                const tela = this.dataset.tela || 'meus-registros';
                this.parentElement.querySelectorAll('.btn-periodo').forEach(b => b.classList.remove('ativo'));
                this.classList.add('ativo');
                if (tela === 'dashboard') App.carregarDashboard(this.dataset.periodo);
                else App.carregarMeusRegistros(this.dataset.periodo);
            });
        });

        // Verificar sessão existente ao carregar a página
        try {
            const res = await fetch('/api/me');
            if (res.ok) {
                const data = await res.json();
                this.usuario = data;
                if (data.senha_temporaria) {
                    this.navegar('trocar-senha');
                } else {
                    this.navegar('menu');
                }
                return;
            }
        } catch (e) { /* sem sessão, mostra login */ }

    },

    async login() {
        const usuario = document.getElementById('login-usuario').value.trim();
        const senha = document.getElementById('login-senha').value;
        const erro = document.getElementById('login-erro');

        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usuario, senha })
            });
            const data = await res.json();

            if (res.ok) {
                this.usuario = data;
                erro.style.display = 'none';

                if (data.senha_temporaria) {
                    this.navegar('trocar-senha');
                } else {
                    this.navegar('menu');
                }
            } else {
                erro.textContent = data.error;
                erro.style.display = 'block';
            }
        } catch {
            erro.textContent = 'Erro de conexão com o servidor';
            erro.style.display = 'block';
        }
    },

    async trocarSenha() {
        const atual = document.getElementById('trocar-senha-atual').value;
        const nova = document.getElementById('trocar-nova-senha').value;
        const confirmar = document.getElementById('trocar-confirmar-senha').value;
        const erro = document.getElementById('trocar-senha-erro');

        if (nova !== confirmar) {
            erro.textContent = 'As senhas não conferem';
            erro.style.display = 'block';
            return;
        }

        try {
            const res = await fetch('/api/usuario/trocar-senha', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ senha_atual: atual, nova_senha: nova })
            });
            const data = await res.json();
            if (res.ok) {
                this.toast('Senha alterada com sucesso!', 'success');
                this.navegar('menu');
            } else {
                erro.textContent = data.error;
                erro.style.display = 'block';
            }
        } catch {
            erro.textContent = 'Erro de conexão';
            erro.style.display = 'block';
        }
    },

    async logout() {
        await fetch('/api/logout', { method: 'POST' });
        this.usuario = null;
        this.navegar('login');
    },

    navegar(tela) {
        document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativa'));
        const el = document.getElementById(`tela-${tela}`);
        if (el) el.classList.add('ativa');
        this.telaAtual = tela;

        if (tela === 'menu') this.renderMenu();
        else if (tela === 'saldo') this.carregarSaldo();
        else if (tela === 'historico') this.carregarHistorico(1);
        else if (tela === 'meus-registros') this.carregarMeusRegistros('hoje');
        else if (tela === 'notificacoes') this.carregarNotificacoes();
        else if (tela === 'feedback') this.renderFeedback();
        else if (tela === 'dashboard') this.carregarDashboard('mes');
        else if (tela === 'conferencia') this.carregarConferencia();
        else if (tela === 'usuarios') this.carregarUsuarios();

        window.scrollTo(0, 0);
    },

    renderMenu() {
        const grid = document.getElementById('menu-grid');
        const perfil = this.usuario?.perfil;
        document.getElementById('menu-usuario').textContent = `${this.usuario?.nome} (${perfil})`;

        const botoes = [
            { label: 'Entrada', icon: '📥', class: 'entrada', action: () => { Forms.iniciarRegistro('entrada'); this.navegar('registro'); } },
            { label: 'Saída', icon: '📤', class: 'saida', action: () => { Forms.iniciarRegistro('saida'); this.navegar('registro'); } },
            { label: 'Devolução', icon: '↩️', class: 'devolucao', action: () => { Forms.iniciarRegistro('devolucao'); this.navegar('registro'); } },
            { label: 'Saldo', icon: '📊', class: 'saldo', action: () => this.navegar('saldo') },
            { label: 'Meus Registros', icon: '👤', class: 'meus-registros', action: () => this.navegar('meus-registros') },
            { label: 'Histórico', icon: '📋', class: 'historico', action: () => this.navegar('historico') },
            { label: 'Feedback', icon: '⭐', class: 'feedback', action: () => this.navegar('feedback') },
        ];

        if (perfil === 'gestor' || perfil === 'diretor') {
            botoes.push(
                { label: 'Notificações', icon: '🔔', class: 'notificacoes', action: () => this.navegar('notificacoes') },
                { label: 'Conferência', icon: '✅', class: 'conferencia', action: () => this.navegar('conferencia') },
                { label: 'Exportar', icon: '📁', class: 'exportar', action: () => this.navegar('exportar') },
                { label: 'Usuários', icon: '👥', class: 'usuarios', action: () => this.navegar('usuarios') },
                { label: 'Dashboard', icon: '📈', class: 'dashboard', action: () => this.navegar('dashboard') },
            );
        }

        grid.innerHTML = '';
        botoes.forEach(b => {
            const btn = document.createElement('button');
            btn.className = `menu-btn ${b.class}`;
            btn.innerHTML = `<span class="menu-icon">${b.icon}</span>${b.label}`;
            btn.onclick = b.action;
            grid.appendChild(btn);
        });

        this.atualizarBadgeNotif();
    },

    async atualizarBadgeNotif() {
        try {
            const res = await fetch('/api/notificacoes/contagem');
            const data = await res.json();
            const badge = document.getElementById('badge-notif');
            const sino = document.getElementById('btn-sino');
            if (data.count > 0) {
                badge.textContent = data.count;
                badge.style.display = 'flex';
                sino.style.display = 'flex';
            } else {
                badge.style.display = 'none';
                sino.style.display = this.usuario?.perfil !== 'operador' ? 'flex' : 'none';
            }
        } catch { /* ignore */ }
    },

    // ── Saldo ──

    async carregarSaldo() {
        const container = document.getElementById('saldo-cards');
        container.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Carregando...</p>';
        try {
            const res = await fetch('/api/saldo');
            const dados = await res.json();
            container.innerHTML = '';
            dados.forEach(item => {
                const card = document.createElement('div');
                card.className = 'saldo-card';
                card.innerHTML = `
                    <h3>${Forms.ICONES[item.categoria] || ''} ${item.categoria}</h3>
                    <span class="saldo-valor">${this.formatarNumero(item.saldo)}</span>
                    <span class="saldo-unidade">${item.unidade}</span>
                `;
                card.onclick = () => this.verSaldoDetalhe(item.categoria);
                container.appendChild(card);
            });
        } catch {
            container.innerHTML = '<p style="padding:16px" class="aviso aviso-error">Erro ao carregar saldo</p>';
        }
    },

    async verSaldoDetalhe(categoria) {
        const container = document.getElementById('saldo-detalhe');
        const cards = document.getElementById('saldo-cards');
        cards.style.display = 'none';
        container.style.display = 'block';

        const voltarBtn = `<button class="btn btn-secondary" onclick="document.getElementById('saldo-cards').style.display='block';document.getElementById('saldo-detalhe').style.display='none'" style="margin:16px">&larr; Voltar</button>`;

        container.innerHTML = `${voltarBtn}<h2 style="padding:0 16px">${categoria}</h2><p style="padding:8px 16px;color:var(--text-muted)">Carregando...</p>`;

        try {
            // Carregar visão agrupada + itens individuais em paralelo
            const [resAgrup, resItems] = await Promise.all([
                fetch(`/api/saldo/${encodeURIComponent(categoria)}/agrupado`),
                fetch(`/api/saldo/${encodeURIComponent(categoria)}`)
            ]);
            const dataAgrup = await resAgrup.json();
            const dataItems = await resItems.json();

            let html = voltarBtn;
            html += `<h2 style="padding:0 16px">${categoria}</h2>`;

            // Mostrar agrupamento por potência/tipo se houver dados
            if (dataAgrup.grupos && dataAgrup.grupos.length > 0) {
                const totalSaldo = dataAgrup.grupos.reduce((s, g) => s + g.saldo, 0);
                html += `<div style="padding:0 16px 8px"><span style="font-size:28px;font-weight:700;color:var(--accent)">${this.formatarNumero(totalSaldo)}</span> <span style="color:var(--text-muted)">${dataAgrup.unidade} total</span></div>`;
                html += `<div style="padding:0 16px 16px">`;
                dataAgrup.grupos.forEach(g => {
                    if (g.saldo <= 0) return;
                    html += `
                        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 16px;margin:4px 0;background:var(--card-bg);border-radius:8px;border-left:4px solid var(--accent)">
                            <span style="font-weight:600;font-size:15px">${g.grupo}</span>
                            <div style="text-align:right">
                                <span style="font-size:20px;font-weight:700;color:var(--accent)">${this.formatarNumero(g.saldo)}</span>
                                <span style="color:var(--text-muted);font-size:12px"> ${dataAgrup.unidade}</span>
                                ${g.entradas > 0 ? `<br><span style="font-size:11px;color:#4ade80">+${this.formatarNumero(g.entradas)} ent</span>` : ''}
                                ${g.saidas > 0 ? `<span style="font-size:11px;color:#f87171;margin-left:4px">-${this.formatarNumero(g.saidas)} saí</span>` : ''}
                            </div>
                        </div>
                    `;
                });
                html += `</div>`;
            }

            // Itens individuais
            html += `<h3 style="padding:8px 16px;color:var(--text-muted);border-top:1px solid var(--border)">Itens individuais (${dataItems.items.length})</h3>`;

            dataItems.items.forEach(item => {
                const dados = item.dados_especificos || {};
                let info = this.formatarDadosEspecificos(dados, categoria);
                html += `
                    <div class="card" onclick="App.verDetalhe(${item.id}, 'saldo')">
                        <div class="card-header">
                            <h3>Nº ${item.numero_sequencial ? String(item.numero_sequencial).padStart(4, '0') : '—'}</h3>
                            <span class="card-badge badge-entrada">Saldo: ${this.formatarNumero(item.saldo_item)}</span>
                        </div>
                        <div class="card-body">
                            ${info ? `<p style="font-weight:600;color:var(--accent)">${info}</p>` : ''}
                            ${item.localizacao ? `<p>📍 ${item.localizacao}</p>` : ''}
                            <p>OC: ${item.ordem_compra || '—'} | Fornecedor: ${item.fornecedor || '—'}</p>
                        </div>
                        <div class="card-footer">
                            <span>${this.formatarData(item.criado_em)}</span>
                        </div>
                    </div>
                `;
            });

            container.innerHTML = html;
        } catch {
            container.innerHTML += '<p class="aviso aviso-error" style="margin:16px">Erro ao carregar detalhes</p>';
        }
    },

    formatarDadosEspecificos(dados, categoria) {
        if (!dados || Object.keys(dados).length === 0) return '';
        if (categoria === 'Transformadores no Estado' || categoria === 'Caixa e Núcleo') {
            const parts = [];
            if (dados.tipo_transformador) parts.push(dados.tipo_transformador === 'monofasico' ? 'Monofásico' : 'Trifásico');
            if (dados.potencia) parts.push(`${dados.potencia} kVA`);
            if (dados.marca) parts.push(dados.marca);
            if (dados.tensao_alta && dados.tensao_baixa) parts.push(`${dados.tensao_alta}/${dados.tensao_baixa}V`);
            if (dados.com_oleo) parts.push(dados.com_oleo === 'com_oleo' ? 'C/ óleo' : 'S/ óleo');
            return parts.join(' · ');
        }
        if (categoria === 'Cobre' || categoria === 'Alumínio') {
            return dados.tipo || '';
        }
        if (categoria === 'Óleo') {
            return dados.tipo_oleo || '';
        }
        if (categoria.includes('Bobinas') || categoria.includes('Chapas')) {
            const parts = [];
            if (dados.tipo_aco) parts.push(dados.tipo_aco);
            if (dados.espessura) parts.push(`${dados.espessura}mm`);
            if (dados.largura) parts.push(`Larg: ${dados.largura}mm`);
            return parts.join(' · ');
        }
        return Object.values(dados).filter(Boolean).join(' | ');
    },

    // ── Histórico ──

    async carregarHistorico(page) {
        this.historicoPagina = page;
        const lista = document.getElementById('historico-lista');
        if (page === 1) lista.innerHTML = '';

        try {
            const res = await fetch(`/api/historico?page=${page}`);
            const data = await res.json();
            this.renderMovimentos(data.items, lista);

            const btnMais = document.getElementById('btn-carregar-mais');
            btnMais.style.display = (page * 30 < data.total) ? 'block' : 'none';
        } catch {
            lista.innerHTML = '<p class="aviso aviso-error" style="margin:16px">Erro ao carregar histórico</p>';
        }
    },

    carregarMaisHistorico() {
        this.carregarHistorico(this.historicoPagina + 1);
    },

    // ── Meus Registros ──

    async carregarMeusRegistros(periodo) {
        const lista = document.getElementById('meus-registros-lista');
        lista.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Carregando...</p>';

        try {
            const res = await fetch(`/api/meus-registros?periodo=${periodo}`);
            const data = await res.json();
            lista.innerHTML = '';
            if (data.items.length === 0) {
                lista.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Nenhum registro encontrado</p>';
                return;
            }
            this.renderMovimentos(data.items, lista);
        } catch {
            lista.innerHTML = '<p class="aviso aviso-error" style="margin:16px">Erro ao carregar</p>';
        }
    },

    renderMovimentos(items, container) {
        items.forEach(item => {
            const dados = item.dados_especificos || {};
            let info = this.formatarDadosEspecificos(dados, item.categoria);

            const badgeClass = item.status === 'estornado' ? 'badge-estornado' :
                item.tipo === 'entrada' ? 'badge-entrada' :
                item.tipo === 'devolucao' ? 'badge-devolucao' : 'badge-saida';

            const tipoLabel = item.status === 'estornado' ? 'ESTORNADO' :
                item.tipo === 'entrada' ? 'ENTRADA' :
                item.tipo === 'devolucao' ? 'DEVOLUÇÃO' : 'SAÍDA';

            let qtdInfo = '';
            if (item.quantidade) {
                const un = item.categoria === 'Óleo' ? 'L' : 'un';
                qtdInfo = `${item.quantidade} ${un}`;
            } else if (item.peso_liquido) {
                qtdInfo = `${item.peso_liquido} kg`;
            }

            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
                <div class="card-header">
                    <h3>${item.categoria}</h3>
                    <span class="card-badge ${badgeClass}">${tipoLabel}</span>
                </div>
                <div class="card-body">
                    ${info ? `<p>${info}</p>` : ''}
                    ${qtdInfo ? `<p><b>${qtdInfo}</b></p>` : ''}
                    ${item.numero_sequencial ? `<p>Nº ${String(item.numero_sequencial).padStart(4, '0')}</p>` : ''}
                </div>
                <div class="card-footer">
                    <span>${this.formatarData(item.criado_em)}</span>
                    <span>${item.operador_nome || ''}</span>
                </div>
            `;
            card.onclick = () => this.verDetalhe(item.id, this.telaAtual);
            container.appendChild(card);
        });
    },

    // ── Detalhe ──

    async verDetalhe(id, telaOrigem) {
        this.historicoTelaAnterior = telaOrigem;
        this.navegar('detalhe');

        const container = document.getElementById('detalhe-conteudo');
        container.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Carregando...</p>';

        try {
            const res = await fetch(`/api/historico/${id}`);
            const item = await res.json();
            const dados = item.dados_especificos || {};
            const fotos = item.fotos || [];

            let html = `<div style="padding:16px">`;

            const badgeClass = item.status === 'estornado' ? 'badge-estornado' :
                item.tipo === 'entrada' ? 'badge-entrada' :
                item.tipo === 'devolucao' ? 'badge-devolucao' : 'badge-saida';
            const tipoLabel = item.tipo === 'entrada' ? 'ENTRADA' : item.tipo === 'devolucao' ? 'DEVOLUÇÃO' : 'SAÍDA';

            html += `<span class="card-badge ${badgeClass}" style="font-size:14px;padding:6px 16px">${tipoLabel}</span>`;
            if (item.status === 'estornado') html += ` <span class="card-badge badge-estornado">ESTORNADO</span>`;
            html += `<h2 style="margin:12px 0">${item.categoria}</h2>`;

            if (item.numero_sequencial) {
                html += `<p style="font-size:24px;font-weight:700;margin:8px 0">Nº ${String(item.numero_sequencial).padStart(4, '0')}</p>`;
                html += `<img src="/api/qrcode/${item.numero_sequencial}" style="width:120px;height:120px;background:white;padding:4px;border-radius:8px;margin:8px 0">`;
            }

            const labelMap = {
                tipo_transformador: 'Tipo', potencia: 'Potência (kVA)', marca: 'Marca',
                tensao_alta: 'Tensão Alta (V)', tensao_baixa: 'Tensão Baixa (V)',
                tipo_envolvente: 'Envolvente', com_oleo: 'Óleo',
                tipo_aco: 'Tipo Aço', espessura: 'Espessura (mm)', largura: 'Largura (mm)',
                tipo: 'Tipo', tipo_oleo: 'Tipo Óleo',
                peso_caixa: 'Peso Caixa (kg)', peso_nucleo: 'Peso Núcleo (kg)',
                altura_caixa: 'Altura Caixa', largura_caixa: 'Largura Caixa', comprimento_caixa: 'Comprimento Caixa',
                altura_nucleo: 'Altura Núcleo', largura_nucleo: 'Largura Núcleo', comprimento_nucleo: 'Comprimento Núcleo',
                altura_janela: 'Altura Janela', largura_janela: 'Largura Janela'
            };
            const valMap = {
                monofasico: 'Monofásico', trifasico: 'Trifásico',
                envolvente: 'Envolvente', empilhado: 'Empilhado',
                com_oleo: 'Com óleo', sem_oleo: 'Sem óleo',
                GO: 'Grão Orientado (GO)', GNO: 'Grão Não Orientado (GNO)'
            };
            for (const [key, val] of Object.entries(dados)) {
                if (val) {
                    const label = labelMap[key] || key;
                    const display = valMap[val] || val;
                    html += `<div class="revisao-item"><label>${label}</label><span>${display}</span></div>`;
                }
            }

            const campos = {
                'Ordem de Compra': item.ordem_compra, 'Nota Fiscal': item.nota_fiscal,
                'Fornecedor': item.fornecedor, 'Ordem de Venda': item.ordem_venda,
                'Cliente': item.cliente, 'OC de Origem': item.ordem_compra_origem,
                'Quantidade': item.quantidade, 'Peso Bruto': item.peso_bruto ? `${item.peso_bruto} kg` : null,
                'Peso Líquido': item.peso_liquido ? `${item.peso_liquido} kg` : null,
                'Localização': item.localizacao, 'Transportadora': item.transportadora,
                'Motorista': item.motorista, 'Placa': item.placa_veiculo,
                'Motivo Devolução': item.motivo_devolucao, 'NF Devolução': item.nota_fiscal_devolucao,
                'Status Recebimento': item.status_recebimento, 'Divergência': item.divergencia_descricao,
                'Observações': item.observacoes, 'Operador': item.operador_nome,
                'Data': this.formatarData(item.criado_em)
            };

            if (this.usuario?.perfil !== 'operador' && item.valor_financeiro) {
                campos['Valor (R$)'] = `R$ ${item.valor_financeiro.toFixed(2)}`;
            }

            for (const [label, val] of Object.entries(campos)) {
                if (val) html += `<div class="revisao-item"><label>${label}</label><span>${val}</span></div>`;
            }

            if (fotos.length > 0) {
                html += `<div class="detalhe-fotos">`;
                fotos.forEach(f => { html += `<img src="${f}" class="detalhe-foto" onclick="window.open('${f}','_blank')">`; });
                html += `</div>`;
            }

            if (item.status === 'ativo') {
                html += `<div style="margin-top:24px;display:flex;gap:8px">`;
                html += `<button class="btn btn-secondary" style="flex:1" onclick="App.solicitarAlteracao(${item.id})">Solicitar Alteração</button>`;
                html += `<button class="btn btn-danger" style="flex:1" onclick="App.solicitarEstorno(${item.id})">Solicitar Estorno</button>`;
                html += `</div>`;

                html += `<div style="margin-top:12px">
                    <label>Alterar Localização</label>
                    <div style="display:flex;gap:8px">
                        <input type="text" id="nova-localizacao" value="${item.localizacao || ''}" placeholder="Nova localização" style="flex:1">
                        <button class="btn btn-primary" onclick="App.alterarLocalizacao(${item.id})">Salvar</button>
                    </div>
                </div>`;

                if (this.usuario?.perfil !== 'operador') {
                    html += `<div style="margin-top:12px">
                        <label>Valor Financeiro (R$)</label>
                        <div style="display:flex;gap:8px">
                            <input type="number" id="novo-valor" value="${item.valor_financeiro || ''}" placeholder="Valor em R$" step="0.01" style="flex:1">
                            <button class="btn btn-primary" onclick="App.atualizarValor(${item.id})">Salvar</button>
                        </div>
                    </div>`;
                }
            }

            html += `</div>`;
            container.innerHTML = html;
        } catch {
            container.innerHTML = '<p class="aviso aviso-error" style="margin:16px">Erro ao carregar detalhe</p>';
        }
    },

    voltarDetalhe() {
        this.navegar(this.historicoTelaAnterior || 'menu');
    },

    async solicitarAlteracao(movId) {
        const motivo = prompt('Motivo da alteração:');
        if (!motivo) return;
        try {
            const res = await fetch('/api/solicitacao', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ movimento_id: movId, tipo: 'edicao', motivo })
            });
            if (res.ok) this.toast('Solicitação enviada!', 'success');
            else this.toast('Erro ao enviar solicitação', 'error');
        } catch { this.toast('Erro de conexão', 'error'); }
    },

    async solicitarEstorno(movId) {
        if (!confirm('Tem certeza que deseja solicitar o estorno deste registro?')) return;
        const motivo = prompt('Motivo do estorno:');
        if (!motivo) return;
        try {
            const res = await fetch('/api/solicitacao', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ movimento_id: movId, tipo: 'estorno', motivo })
            });
            if (res.ok) this.toast('Solicitação de estorno enviada!', 'success');
            else this.toast('Erro ao enviar', 'error');
        } catch { this.toast('Erro de conexão', 'error'); }
    },

    async alterarLocalizacao(movId) {
        const loc = document.getElementById('nova-localizacao')?.value;
        try {
            await fetch(`/api/movimento/${movId}/localizacao`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ localizacao: loc })
            });
            this.toast('Localização atualizada!', 'success');
        } catch { this.toast('Erro', 'error'); }
    },

    async atualizarValor(movId) {
        const valor = parseFloat(document.getElementById('novo-valor')?.value);
        if (isNaN(valor)) { this.toast('Valor inválido', 'error'); return; }
        try {
            await fetch(`/api/movimento/${movId}/valor`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ valor })
            });
            this.toast('Valor atualizado!', 'success');
        } catch { this.toast('Erro', 'error'); }
    },

    // ── Notificações ──

    async carregarNotificacoes() {
        const lista = document.getElementById('notificacoes-lista');
        lista.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Carregando...</p>';

        try {
            const res = await fetch('/api/notificacoes');
            const items = await res.json();
            lista.innerHTML = '';

            if (items.length === 0) {
                lista.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Nenhuma notificação</p>';
                return;
            }

            const naoLidas = [];
            items.forEach(n => {
                const perfil = this.usuario?.perfil;
                const lida = n.destinatario_id ? n.lida :
                    (perfil === 'diretor' ? n.lida_diretor : n.lida_gestor);

                if (!lida) naoLidas.push(n.id);

                const div = document.createElement('div');
                div.className = `notif-item ${lida ? '' : 'nao-lida'}`;
                div.innerHTML = `
                    <div class="notif-dot ${n.prioridade === 'alta' ? 'alta' : ''} ${lida ? 'lida' : ''}"></div>
                    <div class="notif-text">
                        <p>${n.descricao}</p>
                        <small>${this.formatarData(n.criado_em)}</small>
                    </div>
                `;
                lista.appendChild(div);
            });

            if (naoLidas.length > 0) {
                await fetch('/api/notificacoes/marcar-lida', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ids: naoLidas })
                });
                this.atualizarBadgeNotif();
            }
        } catch {
            lista.innerHTML = '<p class="aviso aviso-error" style="margin:16px">Erro ao carregar</p>';
        }
    },

    // ── Feedback ──

    feedbackNota: 0,

    renderFeedback() {
        this.feedbackNota = 0;
        const container = document.getElementById('estrelas-container');
        container.innerHTML = '';
        for (let i = 1; i <= 5; i++) {
            const btn = document.createElement('button');
            btn.className = 'estrela';
            btn.textContent = '★';
            btn.onclick = () => {
                this.feedbackNota = i;
                container.querySelectorAll('.estrela').forEach((s, idx) => {
                    s.classList.toggle('ativa', idx < i);
                });
            };
            container.appendChild(btn);
        }
        document.getElementById('feedback-comentario').value = '';
    },

    async enviarFeedback() {
        if (this.feedbackNota === 0) { this.toast('Selecione uma nota', 'error'); return; }
        try {
            await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nota: this.feedbackNota,
                    comentario: document.getElementById('feedback-comentario').value
                })
            });
            this.toast('Feedback enviado! Obrigado!', 'success');
            this.navegar('menu');
        } catch { this.toast('Erro ao enviar', 'error'); }
    },

    // ── Dashboard ──

    async carregarDashboard(periodo) {
        const container = document.getElementById('dashboard-conteudo');
        container.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Carregando...</p>';

        try {
            const res = await fetch(`/api/dashboard?periodo=${periodo}`);
            const data = await res.json();

            let html = `
                <div class="dash-row">
                    <div class="dash-mini"><h4>Entradas</h4><div class="valor" style="color:var(--success)">${data.entradas}</div></div>
                    <div class="dash-mini"><h4>Saídas</h4><div class="valor" style="color:var(--danger)">${data.saidas}</div></div>
                    <div class="dash-mini"><h4>Devoluções</h4><div class="valor" style="color:var(--pink)">${data.devolucoes}</div></div>
                </div>
            `;

            if (data.divergencias_pendentes > 0) {
                html += `<div class="dash-alerta" onclick="App.navegar('historico')">⚠️ ${data.divergencias_pendentes} entrada(s) com divergência pendente(s) de análise</div>`;
            }
            if (data.sem_valor_financeiro > 0) {
                html += `<div class="dash-alerta" style="border-color:var(--warning);background:rgba(243,156,18,0.15)">💰 ${data.sem_valor_financeiro} registro(s) sem valor financeiro</div>`;
            }
            if (data.solicitacoes_pendentes > 0) {
                html += `<div class="dash-alerta" style="border-color:var(--info);background:rgba(52,152,219,0.15)">📝 ${data.solicitacoes_pendentes} solicitação(ões) de edição/estorno pendente(s)</div>`;
            }
            if (data.solicitacoes_negativo_pendentes > 0) {
                html += `<div class="dash-alerta">⚠️ ${data.solicitacoes_negativo_pendentes} solicitação(ões) de estoque negativo pendente(s)</div>`;
            }

            html += `<h3 style="padding:16px 16px 8px;color:var(--text-muted)">Estoque por Categoria</h3>`;
            data.saldo_categorias.forEach(cat => {
                html += `
                    <div class="dash-card">
                        <h3>${cat.categoria}</h3>
                        <div class="dash-valor">${this.formatarNumero(cat.saldo)} <small style="font-size:14px">${cat.unidade}</small></div>
                        ${cat.valor_total > 0 ? `<p style="color:var(--success);margin-top:4px">R$ ${cat.valor_total.toFixed(2)}</p>` : ''}
                    </div>
                `;
            });

            if (data.ultimas_movimentacoes?.length > 0) {
                html += `<h3 style="padding:16px 16px 8px;color:var(--text-muted)">Últimas Movimentações</h3>`;
                data.ultimas_movimentacoes.forEach(m => {
                    const badgeClass = m.tipo === 'entrada' ? 'badge-entrada' : m.tipo === 'devolucao' ? 'badge-devolucao' : 'badge-saida';
                    let qtd = m.quantidade ? `${m.quantidade}` : m.peso_liquido ? `${m.peso_liquido} kg` : '';
                    html += `
                        <div class="card" onclick="App.verDetalhe(${m.id}, 'dashboard')">
                            <div class="card-header">
                                <h3>${m.categoria}</h3>
                                <span class="card-badge ${badgeClass}">${m.tipo.toUpperCase()}</span>
                            </div>
                            <div class="card-body"><p>${qtd} — ${m.operador || ''}</p></div>
                            <div class="card-footer"><span>${this.formatarData(m.criado_em)}</span></div>
                        </div>
                    `;
                });
            }

            container.innerHTML = html;
        } catch {
            container.innerHTML = '<p class="aviso aviso-error" style="margin:16px">Erro ao carregar dashboard</p>';
        }
    },

    // ── Conferência ──

    async carregarConferencia() {
        const container = document.getElementById('conferencia-conteudo');
        container.innerHTML = `
            <div style="padding:16px">
                <h2>Selecione a categoria para conferir</h2>
                <div class="categoria-grid" style="margin-top:16px">
                    ${Object.keys(Forms.CAMPOS_CATEGORIAS).map(cat =>
                        `<button class="categoria-btn" onclick="App.iniciarConferencia('${cat}')">
                            <span class="cat-icon">${Forms.ICONES[cat] || ''}</span>${cat}
                        </button>`
                    ).join('')}
                </div>
            </div>
        `;
    },

    async iniciarConferencia(categoria) {
        const container = document.getElementById('conferencia-conteudo');
        container.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Carregando itens...</p>';

        try {
            const res = await fetch(`/api/saldo/${encodeURIComponent(categoria)}`);
            const data = await res.json();

            let html = `<div style="padding:16px">
                <h2>${categoria}</h2>
                <p style="color:var(--text-muted);margin-bottom:16px">${data.items.length} itens no sistema</p>
            `;

            this._confItens = {};
            data.items.forEach(item => {
                const seq = item.numero_sequencial ? String(item.numero_sequencial).padStart(4, '0') : '—';
                this._confItens[item.id] = 'pendente';
                html += `
                    <div class="conf-item" id="conf-${item.id}">
                        <div class="conf-info">
                            <h4>Nº ${seq}</h4>
                            <p>OC: ${item.ordem_compra || '—'} | ${item.localizacao || 'Sem localização'}</p>
                        </div>
                        <div class="conf-actions">
                            <button class="btn btn-success" onclick="App.marcarConferido(${item.id}, true)" style="font-size:16px">✓</button>
                            <button class="btn btn-danger" onclick="App.marcarConferido(${item.id}, false)" style="font-size:16px">✗</button>
                        </div>
                    </div>
                `;
            });

            html += `<button class="btn btn-primary btn-full" style="margin-top:16px" onclick="App.finalizarConferencia('${categoria}')">FINALIZAR CONFERÊNCIA</button>`;
            html += `</div>`;
            container.innerHTML = html;
        } catch {
            container.innerHTML = '<p class="aviso aviso-error" style="margin:16px">Erro ao carregar</p>';
        }
    },

    marcarConferido(id, encontrado) {
        this._confItens[id] = encontrado ? 'conferido' : 'nao_encontrado';
        const el = document.getElementById(`conf-${id}`);
        if (el) {
            el.style.background = encontrado ? 'rgba(39,174,96,0.15)' : 'rgba(231,76,60,0.15)';
            el.style.borderLeft = encontrado ? '4px solid var(--success)' : '4px solid var(--danger)';
        }
    },

    async finalizarConferencia(categoria) {
        const resultado = { conferidos: [], nao_encontrados: [], pendentes: [] };
        for (const [id, status] of Object.entries(this._confItens)) {
            if (status === 'conferido') resultado.conferidos.push(parseInt(id));
            else if (status === 'nao_encontrado') resultado.nao_encontrados.push(parseInt(id));
            else resultado.pendentes.push(parseInt(id));
        }

        try {
            await fetch('/api/conferencia', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ categoria, resultado })
            });
            this.toast(`Conferência salva! ${resultado.conferidos.length} conferidos, ${resultado.nao_encontrados.length} não encontrados`, 'success');
            this.carregarConferencia();
        } catch { this.toast('Erro ao salvar', 'error'); }
    },

    // ── Usuários ──

    async carregarUsuarios() {
        const lista = document.getElementById('usuarios-lista');
        lista.innerHTML = '<p style="padding:16px;color:var(--text-muted)">Carregando...</p>';

        try {
            const res = await fetch('/api/usuarios');
            const items = await res.json();
            lista.innerHTML = '';

            items.forEach(u => {
                const tagClass = u.perfil === 'diretor' ? 'tag-diretor' : u.perfil === 'gestor' ? 'tag-gestor' : 'tag-operador';
                const div = document.createElement('div');
                div.className = 'usuario-card';
                div.innerHTML = `
                    <div class="usuario-info">
                        <h3>${u.nome} ${!u.ativo ? '<span class="tag-perfil tag-inativo">INATIVO</span>' : ''}</h3>
                        <p>@${u.usuario} <span class="tag-perfil ${tagClass}">${u.perfil}</span></p>
                    </div>
                    <div class="usuario-actions">
                        <button class="btn btn-secondary" onclick="App.toggleUsuario(${u.id}, ${u.ativo ? 0 : 1})">${u.ativo ? 'Desativar' : 'Ativar'}</button>
                        <button class="btn btn-secondary" onclick="App.resetSenha(${u.id})">Reset</button>
                    </div>
                `;
                lista.appendChild(div);
            });
        } catch {
            lista.innerHTML = '<p class="aviso aviso-error" style="margin:16px">Erro ao carregar</p>';
        }
    },

    mostrarFormUsuario() {
        document.getElementById('form-usuario-modal').style.display = 'flex';
        document.getElementById('usr-nome').value = '';
        document.getElementById('usr-login').value = '';
        document.getElementById('usr-senha').value = '';
    },

    fecharModal(id) {
        document.getElementById(id).style.display = 'none';
    },

    async salvarUsuario() {
        const perfil = document.querySelector('#usr-perfil-group .toggle-btn.ativo')?.dataset.value || 'operador';
        try {
            const res = await fetch('/api/usuarios', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nome: document.getElementById('usr-nome').value,
                    usuario: document.getElementById('usr-login').value,
                    senha: document.getElementById('usr-senha').value,
                    perfil
                })
            });
            if (res.ok) {
                this.fecharModal('form-usuario-modal');
                this.toast('Usuário criado!', 'success');
                this.carregarUsuarios();
            } else {
                const data = await res.json();
                this.toast(data.error || 'Erro', 'error');
            }
        } catch { this.toast('Erro de conexão', 'error'); }
    },

    async toggleUsuario(uid, ativo) {
        try {
            await fetch(`/api/usuarios/${uid}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ativo })
            });
            this.carregarUsuarios();
        } catch { this.toast('Erro', 'error'); }
    },

    async resetSenha(uid) {
        const nova = prompt('Nova senha temporária:', 'temp1234');
        if (!nova) return;
        try {
            await fetch('/api/usuario/reset-senha', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usuario_id: uid, nova_senha: nova })
            });
            this.toast('Senha resetada!', 'success');
        } catch { this.toast('Erro', 'error'); }
    },

    // ── Exportar ──

    exportar(tipo, formato) {
        window.open(`/api/exportar/${tipo}?formato=${formato}`, '_blank');
    },

    // ── Busca Geral ──

    _buscaTimer: null,
    async buscaGeral(q, tela) {
        clearTimeout(this._buscaTimer);
        if (!q || q.length < 2) return;

        this._buscaTimer = setTimeout(async () => {
            try {
                const res = await fetch(`/api/busca-geral?q=${encodeURIComponent(q)}`);
                const items = await res.json();

                const container = tela === 'saldo' ? document.getElementById('saldo-cards') :
                    document.getElementById('historico-lista');

                if (Array.isArray(items) && items.length > 0) {
                    container.innerHTML = '';
                    this.renderMovimentos(items, container);
                }
            } catch { /* ignore */ }
        }, 500);
    },

    // ── QR Scanner ──

    abrirQRScanner() {
        const modal = document.getElementById('qr-modal');
        modal.style.display = 'flex';

        this.qrScanner = new Html5Qrcode('qr-reader');
        this.qrScanner.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 250, height: 250 } },
            async (decodedText) => {
                this.fecharQRScanner();
                try {
                    const res = await fetch('/api/scan-qrcode', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ numero_sequencial: parseInt(decodedText) })
                    });
                    if (res.ok) {
                        const data = await res.json();
                        data.dados_especificos = data.dados_especificos || JSON.parse(data.dados_json || '{}');
                        Forms.preencherComQRCode(data);
                        this.toast('Item encontrado!', 'success');
                    } else {
                        this.toast('Item não encontrado', 'error');
                    }
                } catch { this.toast('Erro ao buscar item', 'error'); }
            }
        ).catch(() => {
            this.toast('Não foi possível abrir a câmera', 'error');
            this.fecharQRScanner();
        });
    },

    fecharQRScanner() {
        document.getElementById('qr-modal').style.display = 'none';
        if (this.qrScanner) {
            this.qrScanner.stop().catch(() => {});
            this.qrScanner = null;
        }
    },

    // ── Utilities ──

    toast(msg, type = '') {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.className = `toast ${type}`;
        el.style.display = 'block';
        setTimeout(() => { el.style.display = 'none'; }, 3000);
    },

    formatarData(dateStr) {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    },

    formatarNumero(n) {
        if (n === null || n === undefined) return '0';
        return Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    }
};

document.addEventListener('DOMContentLoaded', () => App.init());

document.querySelectorAll('#usr-perfil-group .toggle-btn').forEach(btn => {
    btn.addEventListener('click', function () {
        this.parentElement.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('ativo'));
        this.classList.add('ativo');
    });
});

window.addEventListener('online', () => {
    document.getElementById('offline-bar').style.display = 'none';
    App.toast('Conexão restaurada', 'success');
});
window.addEventListener('offline', () => {
    document.getElementById('offline-bar').style.display = 'block';
});
