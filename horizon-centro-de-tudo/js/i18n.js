/* ============================================================
   I18N — textos do jogo.
   Todos os textos ficam aqui, prontos para futuras traduções:
   basta adicionar outro dicionário (ex.: 'en') com as mesmas chaves.
   ============================================================ */
var I18N = (function () {
  var STRINGS = {
    'pt-BR': {
      // ----- Menus -----
      title: 'HORIZON',
      subtitle: 'Centro de Tudo',
      play: 'Jogar',
      continue_: 'Continuar',
      selectLevel: 'Selecionar fase',
      settings: 'Configurações',
      credits: 'Créditos',
      quit: 'Sair',
      back: 'Voltar',
      resume: 'Continuar',
      restart: 'Reiniciar fase',
      toMenu: 'Voltar ao menu',
      tryAgain: 'Tentar novamente',
      paused: 'PAUSADO',
      defeat: 'ESCUDO ESGOTADO',
      defeatHint: 'Você retornará ao último checkpoint.',
      victory: 'FASE CONCLUÍDA',
      newGameWarn: 'Começar um novo jogo apaga o progresso salvo. Continuar?',
      yes: 'Sim',
      no: 'Não',
      locked: 'Bloqueada',

      // ----- Configurações -----
      musicVol: 'Volume da música',
      sfxVol: 'Volume dos efeitos',
      vibration: 'Vibração',
      controlSize: 'Tamanho dos controles',
      quality: 'Qualidade gráfica',
      language: 'Idioma',
      small: 'Pequeno', medium: 'Médio', large: 'Grande',
      low: 'Baixa', mid: 'Média', high: 'Alta',
      on: 'Ligado', off: 'Desligado',
      resetSave: 'Apagar salvamento',
      resetConfirm: 'Apagar todo o progresso?',

      // ----- HUD / jogo -----
      shield: 'Escudo',
      ammo: 'Munição',
      coins: 'Moedas',
      scrap: 'Sucata',
      objective: 'Objetivo',
      pause: 'Pausa',
      inventory: 'Inventário',
      equip: 'Equipar',
      equipped: 'Equipada',
      useCell: 'Usar célula (+40 escudo)',
      shieldCells: 'Células de escudo',
      noAmmo: 'Sem munição!',
      checkpointReached: 'Checkpoint ativado — escudo restaurado',
      gameSaved: 'Jogo salvo',
      weaponFound: 'Nova arma: ',
      cargoDropped: 'Carga derrubada!',
      bossWarning: '⚠ AMEAÇA DETECTADA ⚠',
      exitOpen: 'Saída liberada! Avance até o portal.',
      interactHint: 'Toque em [E] para interagir',
      stageTime: 'Tempo da fase',
      enemiesDown: 'Inimigos derrotados',
      cratesFound: 'Caixas encontradas',
      itemsGot: 'Itens obtidos',
      damage: 'Dano', speed: 'Velocidade', range: 'Alcance',
      rarity_comum: 'Comum', rarity_incomum: 'Incomum',
      rarity_raro: 'Raro', rarity_epico: 'Épico',
      touchToContinue: 'Toque para continuar',
      skip: 'Pular ▸',

      // ----- Armas -----
      w_pistol: 'Pistola', w_sword: 'Espada', w_bow: 'Arco', w_spear: 'Lança',
      w_pistol_d: 'Confiável e precisa. Usa munição encontrada em caixas.',
      w_sword_d: 'Golpes rápidos em sequência. Não usa munição.',
      w_bow_d: 'Segure o ataque para carregar uma flecha mais forte.',
      w_spear_d: 'Alcance longo. Atravessa parte das defesas inimigas.',

      // ----- Fases -----
      lv1_name: 'Primeiro Contato',
      lv2_name: 'Rotas de Carga',
      lv3_name: 'Floresta Mecânica',
      lv4_name: 'Céu de Ferro',
      lv5_name: 'Centro de Tudo',
      lv1_obj: 'Investigue os sinais e derrote o Vigia Prime.',
      lv2_obj: 'Intercepte as cargas e derrote o Carapaça Reforçado.',
      lv3_obj: 'Atravesse a floresta e derrote o Urso Alfa.',
      lv4_obj: 'Sobreviva ao céu e derrote a Ave Rainha.',
      lv5_obj: 'Invada a fortaleza e derrote Serah.',

      // ----- Tutorial -----
      tut_move: 'Use o direcional para andar. Empurre até o fim para correr.',
      tut_jump: 'Toque em [PULO] para saltar sobre obstáculos.',
      tut_attack: 'Toque em [ATAQUE] para atirar com a pistola.',
      tut_crate: 'Aproxime-se da caixa e toque em [E] para abri-la.',
      tut_switch: 'Toque em [Q] para trocar de arma.',
      tut_checkpoint: 'Checkpoints salvam seu progresso e restauram o escudo.',
      tut_charge: 'Com o arco, segure [ATAQUE] para carregar a flecha.',
      tut_carapaca: 'O escudo do Carapaça bloqueia ataques frontais. Ataque por trás!',

      // ----- Chefes -----
      boss_vigia: 'VIGIA PRIME',
      boss_carapaca: 'CARAPAÇA REFORÇADO',
      boss_urso: 'URSO ALFA',
      boss_ave: 'AVE RAINHA',
      boss_dino: 'DEVORADOR MECÂNICO',
      boss_serah: 'SERAH',
      serah_p2: 'Serah convoca suas máquinas!',
      serah_p3: 'Serah ativa a armadura de combate!',
      weakpoint: 'Ponto vulnerável exposto!',

      // ----- História -----
      story_intro: [
        'O mundo mudou. Máquinas percorrem as terras, e pessoas somem sem deixar rastro.',
        'Eu sou apenas um sobrevivente. Mas alguém precisa descobrir de onde essas coisas vêm.',
        'Os rastros levam sempre à mesma direção: uma fortaleza distante que chamam de... Centro de Tudo.'
      ],
      story_lv1: [
        'Perto do meu abrigo, as máquinas pequenas apareceram primeiro.',
        'Vigias observam tudo. Caças perseguem qualquer coisa que se mova.',
        'Se eu quiser respostas, preciso aprender a lutar. Agora.'
      ],
      story_lv2: [
        'Descobri algo: as máquinas transportam cargas por rotas fixas.',
        'Equipamentos, recursos... e cápsulas do tamanho de uma pessoa.',
        'Os Carapaças protegem as cargas. Interceptá-los é arriscado — e necessário.'
      ],
      story_lv3: [
        'Nas cartas encontradas na rota, um nome se repete: SERAH.',
        'Dizem que ela percorre as regiões capturando pessoas que estão sozinhas.',
        'A floresta à frente está infestada de feras mecânicas. É o caminho mais curto.'
      ],
      story_lv4: [
        'Sobrevivi à floresta. As montanhas escondem a rota aérea das máquinas.',
        'Aves de metal cruzam o céu levando suprimentos para a fortaleza.',
        'Estou perto. Consigo ver o Centro de Tudo no horizonte.'
      ],
      story_lv5: [
        'O Centro de Tudo. Corredores de metal, máquinas em construção, celas vazias.',
        'As pessoas capturadas passaram por aqui. Serah está lá dentro.',
        'Hoje isso termina. De um jeito ou de outro.'
      ],
      story_serah_defeat: [
        'SERAH: "Você venceu... impressionante."',
        'SERAH: "Mas acha mesmo que EU construí tudo isso?"',
        'SERAH: "Eu apenas sirvo. A mente por trás das máquinas é muito maior do que nós dois..."',
        'SERAH: "E ela já sabe o seu nome."'
      ],
      story_final_scene: [
        'Em algum lugar distante, uma figura observa tudo através de uma tela...',
        '???: "Serah falhou. Agora será necessário agir."'
      ],
      final_msg1: 'Esta foi apenas a primeira batalha.',
      final_msg2: 'HORIZON 2 — Em breve.',

      // ----- Créditos -----
      creditsText: [
        'HORIZON: CENTRO DE TUDO',
        'Versão 1.0',
        '',
        'Um jogo original de plataforma 2D',
        'Feito com HTML5, Canvas e JavaScript',
        '',
        'Arte, código, áudio e história: originais',
        '',
        'Obrigado por jogar!'
      ]
    }
  };

  var lang = 'pt-BR';

  return {
    t: function (key) {
      var d = STRINGS[lang] || STRINGS['pt-BR'];
      return (d[key] !== undefined) ? d[key] : key;
    },
    setLang: function (l) { if (STRINGS[l]) lang = l; },
    getLang: function () { return lang; },
    available: function () { return Object.keys(STRINGS); }
  };
})();
