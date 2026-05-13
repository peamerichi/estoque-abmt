const Forms = {
    tipoAtual: null,
    categoriaAtual: null,
    dadosEspecificos: {},
    rascunhoTimer: null,
    finalizando: false,

    CAMPOS_CATEGORIAS: {
        'Transformadores no Estado': [
            { id: 'marca', label: 'Marca', tipo: 'text' },
            { id: 'tipo_trafo', label: 'Tipo', tipo: 'toggle', opcoes: ['Monofásico', 'Trifásico'], onChange: 'Forms.atualizarPotencias' },
            { id: 'potencia', label: 'Potência (kVA)', tipo: 'select', opcoes: [] },
            { id: 'tensao_alta', label: 'Tensão de Alta', tipo: 'select_livre', opcoes: ['15 kV', '25 kV', '34 kV'] },
            { id: 'tensao_baixa', label: 'Tensão de Baixa', tipo: 'select_livre', opcoes: ['440-254', '380-220', '220-127'] },
            { id: 'envolvimento', label: 'Envolvimento', tipo: 'toggle', opcoes: ['Envolvente', 'Empilhado'] },
            { id: 'oleo', label: 'Óleo', tipo: 'toggle', opcoes: ['Com óleo', 'Sem óleo'] }
        ],
        'Bobinas de Aço Silício': [
            { id: 'orientacao', label: 'Orientação', tipo: 'toggle', opcoes: ['GO', 'GNO'] },
            { id: 'largura', label: 'Largura (mm)', tipo: 'number' },
            { id: 'espessura', label: 'Espessura (mm)', tipo: 'number' }
        ],
        'Chapas de Aço Silício': [
            { id: 'orientacao', label: 'Orientação', tipo: 'toggle', opcoes: ['GO', 'GNO'] },
            { id: 'espessura', label: 'Espessura (mm)', tipo: 'number' }
        ],
        'Caixa e Núcleo': [
            { id: 'marca', label: 'Marca', tipo: 'text' },
            { id: 'tipo_trafo', label: 'Tipo', tipo: 'toggle', opcoes: ['Monofásico', 'Trifásico'], onChange: 'Forms.atualizarPotencias' },
            { id: 'potencia', label: 'Potência (kVA)', tipo: 'select', opcoes: [] },
            { id: 'tensao_alta', label: 'Tensão de Alta', tipo: 'select_livre', opcoes: ['15 kV', '25 kV', '34 kV'] },
            { id: 'tensao_baixa', label: 'Tensão de Baixa', tipo: 'select_livre', opcoes: ['440-254', '380-220', '220-127'] },
            { id: 'envolvimento', label: 'Envolvimento', tipo: 'toggle', opcoes: ['Envolvente', 'Empilhado'] },
            { id: 'oleo', label: 'Óleo', tipo: 'toggle', opcoes: ['Com óleo', 'Sem óleo'] },
            { id: 'peso_caixa', label: 'Peso da Caixa (kg)', tipo: 'number', onChange: 'Forms.calcularPesoBruto' },
            { id: 'peso_nucleo', label: 'Peso do Núcleo (kg)', tipo: 'number', onChange: 'Forms.calcularPesoBruto' },
            { id: 'caixa_altura', label: 'Caixa - Altura (mm)', tipo: 'number' },
            { id: 'caixa_largura', label: 'Caixa - Largura (mm)', tipo: 'number' },
            { id: 'caixa_comprimento', label: 'Caixa - Comprimento (mm)', tipo: 'number' },
            { id: 'nucleo_altura', label: 'Núcleo - Altura (mm)', tipo: 'number' },
            { id: 'nucleo_largura', label: 'Núcleo - Largura (mm)', tipo: 'number' },
            { id: 'nucleo_comprimento', label: 'Núcleo - Comprimento (mm)', tipo: 'number' },
            { id: 'janela_altura', label: 'Janela do Núcleo - Altura (mm)', tipo: 'number' },
            { id: 'janela_largura', label: 'Janela do Núcleo - Largura (mm)', tipo: 'number' }
        ],
        'Cobre': [
            { id: 'tipo_cobre', label: 'Tipo', tipo: 'toggle', opcoes: ['Mel', 'Misto', 'Cobre de 3º', 'Cobre com Papel'] }
        ],
        'Alumínio': [
            { id: 'tipo_aluminio', label: 'Tipo', tipo: 'toggle', opcoes: ['Bloco', 'Perfil', 'Cabo'] }
        ],
        'Óleo': [
            { id: 'condicao', label: 'Condição', tipo: 'toggle', opcoes: ['Usado', 'Novo'] }
        ]
    },

    POTENCIAS: {
        'Monofásico': [5, 10, 15, 25, 37.5, 50, 75, 100],
        'Trifásico': [15, 30, 45, 75, 112.5, 150, 225, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000]
    },

    CATEGORIAS_POR_QUANTIDADE: ['Transformadores no Estado', 'Caixa e Núcleo', 'Óleo'],
    CATEGORIAS_POR_PESO: ['Bobinas de Aço Silício', 'Chapas de Aço Silício', 'Cobre', 'Alumínio'],

    ICONES: {
        'Transformadores no Estado': '⚡',
        'Bobinas de Aço Silício': '🔩',
        'Chapas de Aço Silício': '📄',
        'Caixa e Núcleo': '📦',
        'Cobre': '🟤',
        'Alumínio': '⬜',
        'Óleo': '🛢️'
    },

    iniciarRegistro(tipo) {
        this.tipoAtual = tipo;
        this.categoriaAtual = null;
        this.dadosEspecificos = {};
        this.finalizando = false;
        Camera.reset();

        const titulo = document.getElementById('registro-titulo');
        titulo.textContent = tipo === 'entrada' ? 'ENTRADA' : tipo === 'saida' ? 'SAÍDA' : 'DEVOLUÇÃO';
        titulo.style.color = tipo === 'entrada' ? '#27ae60' : tipo === 'saida' ? '#e74c3c' : '#fd79a8';

        document.getElementById('registro-etapa-categoria').style.display = 'block';
        document.getElementById('registro-etapa-form').style.display = 'none';
        document.getElementById('registro-etapa-revisao').style.display = 'none';
        document.getElementById('registro-etapa-sucesso').style.display = 'none';

        this.renderCategorias();

        if (tipo === 'saida' || tipo === 'devolucao') {
            const scanBtn = document.createElement('div');
            scanBtn.style.padding = '16px';
            scanBtn.innerHTML = '<button class="btn btn-secondary btn-full" onclick="App.abrirQRScanner()">ESCANEAR QR CODE</button>';
            const grid = document.getElementById('categoria-grid');
            grid.parentNode.insertBefore(scanBtn, grid);
        }
    },

    renderCategorias() {
        const grid = document.getElementById('categoria-grid');
        grid.innerHTML = '';
        const categorias = Object.keys(this.CAMPOS_CATEGORIAS);
        categorias.forEach(cat => {
            const btn = document.createElement('button');
            btn.className = 'categoria-btn';
            btn.innerHTML = `<span class="cat-icon">${this.ICONES[cat] || '📋'}</span>${cat}`;
            btn.onclick = () => this.selecionarCategoria(cat);
            grid.appendChild(btn);
        });
    },

    selecionarCategoria(cat) {
        this.categoriaAtual = cat;
        document.getElementById('registro-etapa-categoria').style.display = 'none';
        document.getElementById('registro-etapa-form').style.display = 'block';
        this.renderFormulario();
        this.iniciarAutoSave();
    },

    renderFormulario() {
        const especificos = document.getElementById('campos-especificos');
        const comuns = document.getElementById('campos-comuns');
        especificos.innerHTML = '';
        comuns.innerHTML = '';

        const campos = this.CAMPOS_CATEGORIAS[this.categoriaAtual] || [];
        campos.forEach(campo => {
            especificos.appendChild(this.criarCampo(campo));
        });

        comuns.innerHTML = this.renderCamposComuns();
        this.bindCamposComuns();
    },

    criarCampo(campo) {
        const div = document.createElement('div');
        div.className = 'campo-wrapper';

        if (campo.tipo === 'text' || campo.tipo === 'number') {
            div.innerHTML = `
                <label>${campo.label}</label>
                <input type="${campo.tipo === 'number' ? 'number' : 'text'}" id="esp-${campo.id}"
                    placeholder="${campo.label}" step="any"
                    oninput="Forms.dadosEspecificos['${campo.id}'] = this.value; ${campo.onChange ? campo.onChange + '()' : ''}">
            `;
        } else if (campo.tipo === 'toggle') {
            let html = `<label>${campo.label}</label><div class="toggle-group" id="tg-${campo.id}">`;
            campo.opcoes.forEach(op => {
                html += `<button type="button" class="toggle-btn" data-value="${op}"
                    onclick="Forms.selecionarToggle('${campo.id}', '${op}', this); ${campo.onChange ? campo.onChange + '()' : ''}">${op}</button>`;
            });
            html += '</div>';
            div.innerHTML = html;
        } else if (campo.tipo === 'select') {
            div.innerHTML = `
                <label>${campo.label}</label>
                <select id="esp-${campo.id}" onchange="Forms.dadosEspecificos['${campo.id}'] = this.value">
                    <option value="">Selecione...</option>
                </select>
            `;
        } else if (campo.tipo === 'select_livre') {
            let html = `<label>${campo.label}</label>
                <div class="toggle-group" id="tg-${campo.id}">`;
            campo.opcoes.forEach(op => {
                html += `<button type="button" class="toggle-btn" data-value="${op}"
                    onclick="Forms.selecionarSelectLivre('${campo.id}', '${op}', this)">${op}</button>`;
            });
            html += `<button type="button" class="toggle-btn" data-value="outros"
                onclick="Forms.selecionarSelectLivre('${campo.id}', 'outros', this)">Outros</button>`;
            html += `</div><input type="text" id="esp-${campo.id}-livre" placeholder="Digite o valor..."
                style="display:none; margin-top:8px" oninput="Forms.dadosEspecificos['${campo.id}'] = this.value">`;
            div.innerHTML = html;
        }

        return div;
    },

    selecionarToggle(campoId, valor, btn) {
        const group = btn.parentElement;
        group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('ativo'));
        btn.classList.add('ativo');
        this.dadosEspecificos[campoId] = valor;
    },

    selecionarSelectLivre(campoId, valor, btn) {
        const group = btn.parentElement;
        group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('ativo'));
        btn.classList.add('ativo');
        const input = document.getElementById(`esp-${campoId}-livre`);
        if (valor === 'outros') {
            input.style.display = 'block';
            input.focus();
        } else {
            input.style.display = 'none';
            this.dadosEspecificos[campoId] = valor;
        }
    },

    atualizarPotencias() {
        const tipo = Forms.dadosEspecificos['tipo_trafo'];
        if (!tipo) return;
        const select = document.getElementById('esp-potencia');
        if (!select) return;
        const pots = Forms.POTENCIAS[tipo] || [];
        select.innerHTML = '<option value="">Selecione...</option>';
        pots.forEach(p => {
            select.innerHTML += `<option value="${p}">${p} kVA</option>`;
        });
    },

    calcularPesoBruto() {
        const pc = parseFloat(Forms.dadosEspecificos['peso_caixa'] || 0);
        const pn = parseFloat(Forms.dadosEspecificos['peso_nucleo'] || 0);
        const pesoBruto = pc + pn;
        const input = document.getElementById('com-peso-bruto');
        if (input && Forms.categoriaAtual === 'Caixa e Núcleo') {
            input.value = pesoBruto > 0 ? pesoBruto.toFixed(2) : '';
            input.readOnly = true;
        }
    },

    renderCamposComuns() {
        const tipo = this.tipoAtual;
        const cat = this.categoriaAtual;
        const usaPeso = this.CATEGORIAS_POR_PESO.includes(cat);
        const usaQtd = this.CATEGORIAS_POR_QUANTIDADE.includes(cat);
        let html = '';

        if (tipo === 'entrada') {
            html += `
                <label>Ordem de Compra *</label>
                <input type="text" id="com-oc" placeholder="Nº da Ordem de Compra" required onblur="Forms.verificarOC()">
                <div id="aviso-oc" style="display:none"></div>
                <label>Nota Fiscal *</label>
                <input type="text" id="com-nf" placeholder="Nº da Nota Fiscal" required>
                <label>Fornecedor *</label>
                <input type="text" id="com-fornecedor" placeholder="Nome do fornecedor" required>
            `;
            if (usaQtd) {
                const un = cat === 'Óleo' ? 'litros' : 'unidades';
                html += `<label>Quantidade (${un}) *</label><input type="number" id="com-quantidade" placeholder="Quantidade" step="any" required>`;
            }
            if (usaPeso || cat === 'Caixa e Núcleo') {
                html += `<label>Peso Bruto (kg) *</label><input type="number" id="com-peso-bruto" placeholder="Peso bruto" step="any" ${cat === 'Caixa e Núcleo' ? 'readonly' : ''}>`;
                html += `<label>Peso Líquido (kg) *</label><input type="number" id="com-peso-liquido" placeholder="Peso líquido" step="any">`;
            }
            html += `
                <label>Transportadora</label>
                <input type="text" id="com-transportadora" placeholder="Nome da transportadora (opcional)">
                <label>Motorista</label>
                <input type="text" id="com-motorista" placeholder="Nome do motorista (opcional)">
                <label>Placa do Caminhão</label>
                <input type="text" id="com-placa" placeholder="Placa do veículo (opcional)">
                <label>Localização</label>
                <input type="text" id="com-localizacao" placeholder="Ex: Corredor A, Prateleira 3 (opcional)">
                <label>Status de Recebimento *</label>
                <div class="toggle-group" id="tg-status-recebimento">
                    <button type="button" class="toggle-btn ativo" data-value="conforme" onclick="Forms.setStatusRecebimento('conforme', this)">Conforme</button>
                    <button type="button" class="toggle-btn" data-value="com_divergencia" onclick="Forms.setStatusRecebimento('com_divergencia', this)">Com divergência</button>
                </div>
                <div id="divergencia-container" style="display:none">
                    <label>Tipo de divergência *</label>
                    <div class="divergencia-options" id="divergencia-options">
                        <div class="divergencia-opt" onclick="Forms.toggleDivergencia(this)" data-value="Quantidade diferente da OC">
                            <div class="divergencia-check"></div><span>Quantidade diferente da OC</span>
                        </div>
                        <div class="divergencia-opt" onclick="Forms.toggleDivergencia(this)" data-value="Material danificado">
                            <div class="divergencia-check"></div><span>Material danificado</span>
                        </div>
                        <div class="divergencia-opt" onclick="Forms.toggleDivergencia(this)" data-value="Material diferente do pedido">
                            <div class="divergencia-check"></div><span>Material diferente do pedido</span>
                        </div>
                        <div class="divergencia-opt" onclick="Forms.toggleDivergencia(this)" data-value="Embalagem violada">
                            <div class="divergencia-check"></div><span>Embalagem violada</span>
                        </div>
                        <div class="divergencia-opt" onclick="Forms.toggleDivergencia(this)" data-value="Outros">
                            <div class="divergencia-check"></div><span>Outros</span>
                        </div>
                    </div>
                    <input type="text" id="divergencia-outros-texto" placeholder="Descreva a divergência..." style="display:none; margin-top:8px">
                    <label>Observação sobre a divergência</label>
                    <textarea id="divergencia-obs" rows="2" placeholder="Observação adicional (opcional)"></textarea>
                </div>
            `;
        } else if (tipo === 'saida') {
            html += `
                <label>Ordem de Venda *</label>
                <input type="text" id="com-ov" placeholder="Nº da Ordem de Venda" required onblur="Forms.verificarOV()">
                <div id="aviso-ov" style="display:none"></div>
                <label>Cliente/Destino *</label>
                <input type="text" id="com-cliente" placeholder="Nome do cliente" required>
                <label>Ordem de Compra de Origem *</label>
                <select id="com-oc-origem" required><option value="">Carregando OCs...</option></select>
            `;
            if (usaQtd) {
                const un = cat === 'Óleo' ? 'litros' : 'unidades';
                html += `<label>Quantidade (${un}) *</label><input type="number" id="com-quantidade" placeholder="Quantidade" step="any" required>`;
            }
            if (usaPeso || cat === 'Caixa e Núcleo') {
                html += `<label>Peso Bruto (kg) *</label><input type="number" id="com-peso-bruto" placeholder="Peso bruto" step="any">`;
                html += `<label>Peso Líquido (kg) *</label><input type="number" id="com-peso-liquido" placeholder="Peso líquido" step="any">`;
            }
            html += `
                <label>Transportadora</label>
                <input type="text" id="com-transportadora" placeholder="Transportadora (opcional)">
                <label>Motorista</label>
                <input type="text" id="com-motorista" placeholder="Motorista (opcional)">
                <label>Placa do Caminhão</label>
                <input type="text" id="com-placa" placeholder="Placa (opcional)">
            `;
        } else if (tipo === 'devolucao') {
            html += `
                <label>Ordem de Compra de Origem *</label>
                <select id="com-oc-origem" required><option value="">Carregando OCs...</option></select>
                <label>Fornecedor</label>
                <input type="text" id="com-fornecedor" placeholder="Preenchido automaticamente" readonly>
                <label>Motivo da Devolução *</label>
                <textarea id="com-motivo-devolucao" rows="2" placeholder="Motivo da devolução" required></textarea>
            `;
            if (usaQtd) {
                const un = cat === 'Óleo' ? 'litros' : 'unidades';
                html += `<label>Quantidade (${un}) *</label><input type="number" id="com-quantidade" placeholder="Quantidade" step="any" required>`;
            }
            if (usaPeso || cat === 'Caixa e Núcleo') {
                html += `<label>Peso Bruto (kg) *</label><input type="number" id="com-peso-bruto" placeholder="Peso bruto" step="any">`;
                html += `<label>Peso Líquido (kg) *</label><input type="number" id="com-peso-liquido" placeholder="Peso líquido" step="any">`;
            }
            html += `
                <label>NF de Devolução</label>
                <input type="text" id="com-nf-devolucao" placeholder="Nº da NF de devolução (opcional)">
                <label>Transportadora</label>
                <input type="text" id="com-transportadora" placeholder="Transportadora (opcional)">
                <label>Motorista</label>
                <input type="text" id="com-motorista" placeholder="Motorista (opcional)">
                <label>Placa do Caminhão</label>
                <input type="text" id="com-placa" placeholder="Placa (opcional)">
            `;
        }

        return html;
    },

    bindCamposComuns() {
        if (this.tipoAtual === 'saida' || this.tipoAtual === 'devolucao') {
            this.carregarOCsDisponiveis();
        }
        this.statusRecebimento = 'conforme';
        this.divergenciasSelecionadas = [];
    },

    async carregarOCsDisponiveis() {
        try {
            const res = await fetch(`/api/ocs-disponiveis?categoria=${encodeURIComponent(this.categoriaAtual)}`);
            const ocs = await res.json();
            const select = document.getElementById('com-oc-origem');
            if (!select) return;
            select.innerHTML = '<option value="">Selecione a OC de origem...</option>';
            ocs.forEach(oc => {
                select.innerHTML += `<option value="${oc.ordem_compra}" data-fornecedor="${oc.fornecedor}">
                    ${oc.ordem_compra} — ${oc.fornecedor} (saldo: ${oc.saldo} ${oc.unidade})</option>`;
            });
            select.onchange = () => {
                const opt = select.options[select.selectedIndex];
                if (this.tipoAtual === 'devolucao') {
                    const forn = document.getElementById('com-fornecedor');
                    if (forn) forn.value = opt.dataset.fornecedor || '';
                }
            };
        } catch {
            App.toast('Erro ao carregar OCs', 'error');
        }
    },

    setStatusRecebimento(status, btn) {
        const group = btn.parentElement;
        group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('ativo'));
        btn.classList.add('ativo');
        this.statusRecebimento = status;
        document.getElementById('divergencia-container').style.display = status === 'com_divergencia' ? 'block' : 'none';
    },

    toggleDivergencia(el) {
        el.classList.toggle('selecionado');
        const val = el.dataset.value;
        if (el.classList.contains('selecionado')) {
            if (!this.divergenciasSelecionadas.includes(val)) this.divergenciasSelecionadas.push(val);
        } else {
            this.divergenciasSelecionadas = this.divergenciasSelecionadas.filter(v => v !== val);
        }
        const outrosTexto = document.getElementById('divergencia-outros-texto');
        if (outrosTexto) {
            outrosTexto.style.display = this.divergenciasSelecionadas.includes('Outros') ? 'block' : 'none';
        }
    },

    async verificarOC() {
        const oc = document.getElementById('com-oc')?.value?.trim();
        if (!oc) return;
        try {
            const res = await fetch(`/api/verificar-oc?oc=${encodeURIComponent(oc)}&categoria=${encodeURIComponent(this.categoriaAtual)}`);
            const data = await res.json();
            const aviso = document.getElementById('aviso-oc');
            if (data.existe && aviso) {
                aviso.style.display = 'block';
                aviso.className = 'aviso aviso-warning';
                aviso.innerHTML = `Esta OC já possui registros anteriores. <b>Entrega complementar?</b>`;
            } else if (aviso) {
                aviso.style.display = 'none';
            }
        } catch { /* ignore */ }
    },

    async verificarOV() {
        const ov = document.getElementById('com-ov')?.value?.trim();
        if (!ov) return;
        try {
            const res = await fetch(`/api/verificar-ov?ov=${encodeURIComponent(ov)}&categoria=${encodeURIComponent(this.categoriaAtual)}`);
            const data = await res.json();
            const aviso = document.getElementById('aviso-ov');
            if (data.existe && aviso) {
                aviso.style.display = 'block';
                aviso.className = 'aviso aviso-warning';
                aviso.innerHTML = `Esta OV já possui saídas anteriores. <b>Saída complementar?</b>`;
            } else if (aviso) {
                aviso.style.display = 'none';
            }
        } catch { /* ignore */ }
    },

    coletarDados() {
        const dados = {
            tipo: this.tipoAtual,
            categoria: this.categoriaAtual,
            dados_especificos: { ...this.dadosEspecificos },
            fotos: [...Camera.fotos],
            observacoes: document.getElementById('reg-observacoes')?.value || '',
            uuid_cliente: crypto.randomUUID()
        };

        const val = (id) => document.getElementById(id)?.value?.trim() || null;
        const num = (id) => { const v = parseFloat(document.getElementById(id)?.value); return isNaN(v) ? null : v; };

        if (this.tipoAtual === 'entrada') {
            dados.ordem_compra = val('com-oc');
            dados.nota_fiscal = val('com-nf');
            dados.fornecedor = val('com-fornecedor');
            dados.localizacao = val('com-localizacao');
            dados.status_recebimento = this.statusRecebimento;
            if (this.statusRecebimento === 'com_divergencia') {
                let desc = this.divergenciasSelecionadas.join('; ');
                const outrosTexto = val('divergencia-outros-texto');
                if (outrosTexto) desc += ` — ${outrosTexto}`;
                const obs = val('divergencia-obs');
                if (obs) desc += ` | Obs: ${obs}`;
                dados.divergencia_descricao = desc;
            }
        } else if (this.tipoAtual === 'saida') {
            dados.ordem_venda = val('com-ov');
            dados.cliente = val('com-cliente');
            dados.ordem_compra_origem = val('com-oc-origem');
        } else if (this.tipoAtual === 'devolucao') {
            dados.ordem_compra_origem = val('com-oc-origem');
            dados.fornecedor = val('com-fornecedor');
            dados.motivo_devolucao = document.getElementById('com-motivo-devolucao')?.value?.trim() || null;
            dados.nota_fiscal_devolucao = val('com-nf-devolucao');
        }

        dados.quantidade = num('com-quantidade');
        dados.peso_bruto = num('com-peso-bruto');
        dados.peso_liquido = num('com-peso-liquido');
        dados.transportadora = val('com-transportadora');
        dados.motorista = val('com-motorista');
        dados.placa_veiculo = val('com-placa');

        return dados;
    },

    revisarRegistro() {
        if (Camera.fotos.length < 1) {
            App.toast('Tire pelo menos 1 foto', 'error');
            return;
        }

        const dados = this.coletarDados();

        if (this.tipoAtual === 'entrada' && (!dados.ordem_compra || !dados.nota_fiscal || !dados.fornecedor)) {
            App.toast('Preencha OC, NF e Fornecedor', 'error'); return;
        }
        if (this.tipoAtual === 'saida' && (!dados.ordem_venda || !dados.cliente || !dados.ordem_compra_origem)) {
            App.toast('Preencha OV, Cliente e OC de origem', 'error'); return;
        }
        if (this.tipoAtual === 'devolucao' && (!dados.ordem_compra_origem || !dados.motivo_devolucao)) {
            App.toast('Preencha OC de origem e Motivo', 'error'); return;
        }

        document.getElementById('registro-etapa-form').style.display = 'none';
        document.getElementById('registro-etapa-revisao').style.display = 'block';

        const container = document.getElementById('revisao-conteudo');
        let html = `<div class="revisao-item"><label>Tipo</label><span>${dados.tipo.toUpperCase()}</span></div>`;
        html += `<div class="revisao-item"><label>Categoria</label><span>${dados.categoria}</span></div>`;

        for (const [key, val] of Object.entries(dados.dados_especificos)) {
            if (val) html += `<div class="revisao-item"><label>${key}</label><span>${val}</span></div>`;
        }

        const camposLabel = {
            ordem_compra: 'Ordem de Compra', nota_fiscal: 'Nota Fiscal', fornecedor: 'Fornecedor',
            ordem_venda: 'Ordem de Venda', cliente: 'Cliente', ordem_compra_origem: 'OC de Origem',
            quantidade: 'Quantidade', peso_bruto: 'Peso Bruto (kg)', peso_liquido: 'Peso Líquido (kg)',
            transportadora: 'Transportadora', motorista: 'Motorista', placa_veiculo: 'Placa',
            localizacao: 'Localização', motivo_devolucao: 'Motivo da Devolução',
            nota_fiscal_devolucao: 'NF de Devolução', observacoes: 'Observações'
        };

        for (const [key, label] of Object.entries(camposLabel)) {
            if (dados[key]) html += `<div class="revisao-item"><label>${label}</label><span>${dados[key]}</span></div>`;
        }

        html += `<div class="revisao-item"><label>Fotos</label><span>${dados.fotos.length} foto(s)</span></div>`;
        container.innerHTML = html;
    },

    voltarParaForm() {
        document.getElementById('registro-etapa-revisao').style.display = 'none';
        document.getElementById('registro-etapa-form').style.display = 'block';
    },

    async finalizar() {
        if (this.finalizando) return;
        this.finalizando = true;
        const btn = document.getElementById('btn-finalizar');
        btn.disabled = true;
        btn.textContent = 'ENVIANDO...';

        const dados = this.coletarDados();

        try {
            const res = await fetch('/api/movimento', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dados)
            });
            const result = await res.json();

            if (res.ok) {
                this.pararAutoSave();
                this.limparRascunho();

                document.getElementById('registro-etapa-revisao').style.display = 'none';
                document.getElementById('registro-etapa-sucesso').style.display = 'block';

                if (result.numero_sequencial) {
                    document.getElementById('sucesso-sequencial').textContent = `Nº ${String(result.numero_sequencial).padStart(4, '0')}`;
                    document.getElementById('sucesso-qrcode').innerHTML =
                        `<img src="/api/qrcode/${result.numero_sequencial}" alt="QR Code">`;
                } else {
                    document.getElementById('sucesso-sequencial').textContent = '';
                    document.getElementById('sucesso-qrcode').innerHTML = '';
                }

                if (navigator.vibrate) navigator.vibrate(200);

                try {
                    const audio = new AudioContext();
                    const osc = audio.createOscillator();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(800, audio.currentTime);
                    osc.connect(audio.destination);
                    osc.start();
                    osc.stop(audio.currentTime + 0.15);
                } catch { /* ignore */ }

            } else if (result.requer_autorizacao) {
                btn.disabled = false;
                btn.textContent = 'FINALIZAR';
                this.finalizando = false;
                if (confirm(`${result.error}\nSaldo atual: ${result.saldo_atual} ${result.unidade}\nSolicitado: ${result.solicitado} ${result.unidade}\n\nDeseja solicitar autorização de estoque negativo?`)) {
                    await this.solicitarNegativo(dados, result);
                }
            } else {
                App.toast(result.error || 'Erro ao registrar', 'error');
                btn.disabled = false;
                btn.textContent = 'FINALIZAR';
                this.finalizando = false;
            }
        } catch {
            App.toast('Erro de conexão', 'error');
            btn.disabled = false;
            btn.textContent = 'FINALIZAR';
            this.finalizando = false;
        }
    },

    async solicitarNegativo(dados, info) {
        try {
            await fetch('/api/solicitacao-negativo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    movimento_pendente: dados,
                    saldo_atual: info.saldo_atual,
                    quantidade_solicitada: info.solicitado,
                    categoria: dados.categoria
                })
            });
            App.toast('Solicitação enviada ao gestor/diretor', 'success');
            App.navegar('menu');
        } catch {
            App.toast('Erro ao solicitar autorização', 'error');
        }
    },

    iniciarAutoSave() {
        this.pararAutoSave();
        this.rascunhoTimer = setInterval(() => {
            this.salvarRascunho();
        }, 10000);
    },

    pararAutoSave() {
        if (this.rascunhoTimer) {
            clearInterval(this.rascunhoTimer);
            this.rascunhoTimer = null;
        }
    },

    async salvarRascunho() {
        try {
            await fetch('/api/rascunho', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tipo: this.tipoAtual,
                    categoria: this.categoriaAtual,
                    dados: this.coletarDados()
                })
            });
        } catch { /* silent */ }
    },

    async limparRascunho() {
        try {
            const res = await fetch('/api/rascunho');
            const rascunhos = await res.json();
            for (const r of rascunhos) {
                if (r.tipo === this.tipoAtual && r.categoria === this.categoriaAtual) {
                    await fetch(`/api/rascunho/${r.id}`, { method: 'DELETE' });
                }
            }
        } catch { /* silent */ }
    },

    preencherComQRCode(dados) {
        this.categoriaAtual = dados.categoria;
        this.dadosEspecificos = dados.dados_especificos || {};

        document.getElementById('registro-etapa-categoria').style.display = 'none';
        document.getElementById('registro-etapa-form').style.display = 'block';
        this.renderFormulario();

        for (const [key, val] of Object.entries(this.dadosEspecificos)) {
            const input = document.getElementById(`esp-${key}`);
            if (input) input.value = val;
            const toggles = document.querySelectorAll(`#tg-${key} .toggle-btn`);
            toggles.forEach(t => {
                if (t.dataset.value === val) t.classList.add('ativo');
            });
        }

        if (this.tipoAtual === 'saida' || this.tipoAtual === 'devolucao') {
            this.carregarOCsDisponiveis();
        }

        if (this.tipoAtual === 'devolucao' && dados.fornecedor) {
            const forn = document.getElementById('com-fornecedor');
            if (forn) forn.value = dados.fornecedor;
        }
    }
};
