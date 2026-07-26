# Horizon: Centro de Tudo (v1.0)

Jogo 2D de plataforma com **movimentação lateral, combate contra máquinas, exploração,
evolução de equipamentos e chefes**, feito para celulares (Android/iOS) e navegador.

O mundo está sendo dominado por criaturas mecânicas. Você controla um sobrevivente que
investiga a origem das máquinas — e todos os rastros levam a uma fortaleza chamada
**Centro de Tudo**, comandada pela misteriosa **Serah**.

## Conceito

- 5 fases principais, cada uma com tema, inimigos e chefe próprios:
  1. **Primeiro Contato** — tutorial, Vigias e Caças. Chefe: Vigia Prime.
  2. **Rotas de Carga** — intercepte Carapaças transportando cargas. Chefe: Carapaça Reforçado.
  3. **Floresta Mecânica** — Ursos Mecânicos e objetos arremessados. Chefe: Urso Alfa.
  4. **Céu de Ferro** — Aves Robóticas e travessias perigosas. Chefe: Ave Rainha.
  5. **Centro de Tudo** — lasers, plataformas móveis, todos os inimigos, o Dinossauro
     Mecânico e a batalha final contra **Serah em 3 partes** (com gancho para o Horizon 2).
- Escudo de energia = vida (com invulnerabilidade temporária após dano).
- 4 armas (Pistola, Espada, Arco com tiro carregado, Lança perfurante), encontradas por
  exploração, caixas especiais e cargas de inimigos — nunca apenas derrotando chefes.
- Caixas com raridades (comum / incomum / raro / épico); caixas escondidas dão mais.
- Inventário simples com comparação de dano/velocidade/alcance e células de escudo.
- Checkpoints, salvamento automático (localStorage), estatísticas de fim de fase.
- Controles de toque (joystick virtual + botões) e teclado.
- Áudio 100% procedural (WebAudio) — efeitos e músicas temporários, prontos para troca.

## Tecnologia

O jogo foi originalmente planejado para Godot/GDScript, mas este repositório entrega a
alternativa prevista: **HTML5 + Canvas + JavaScript puro** (sem dependências e sem build),
responsivo e pronto para empacotamento nativo via Capacitor. Isso mantém o jogo leve,
rodando bem em celulares intermediários (pool de projéteis, limite de partículas,
resolução adaptável, inimigos só atualizam perto da tela).

## Estrutura das pastas

```
horizon-centro-de-tudo/
├── index.html            # página única; carrega os scripts em ordem
├── css/style.css         # tela cheia, sem scroll
└── js/
    ├── i18n.js           # todos os textos (pronto p/ traduções)
    ├── config.js         # constantes, ARMAS e raridades (dados)
    ├── save_system.js    # salvamento automático (localStorage)
    ├── audio.js          # SFX e música procedurais (WebAudio)
    ├── mobile_controls.js# teclado + joystick/botões de toque
    ├── effects.js        # partículas, tremor de tela, avisos
    ├── projectiles.js    # pool de projéteis reutilizáveis
    ├── weapons.js        # comportamento das armas (melee/ranged/carga)
    ├── loot.js           # caixas, raridades, itens, coleta
    ├── player.js         # jogador + física compartilhada (Physics)
    ├── enemies.js        # classe base Enemy + 6 máquinas (IA por estados)
    ├── bosses.js         # 5 chefes + Serah (3 partes)
    ├── levels.js         # dados das 5 fases + cenários parallax
    ├── story.js          # diálogos, cena final e gancho do Horizon 2
    ├── ui.js             # menus, HUD, inventário, telas
    ├── game.js           # máquina de estados da partida
    └── main.js           # boot, laço principal, redimensionamento
```

## Como abrir e executar

Não há build. Basta servir a pasta por HTTP (ou abrir `index.html` direto no navegador —
funciona, mas um servidor local é mais fiel ao ambiente do celular):

```bash
cd horizon-centro-de-tudo
python3 -m http.server 8080
# abra http://localhost:8080
```

Para testar no celular na mesma rede: acesse `http://IP_DO_COMPUTADOR:8080`.

### Controles

| Ação          | Teclado                  | Toque                       |
|---------------|--------------------------|-----------------------------|
| Mover/correr  | A/D ou ←/→ (Shift corre) | Joystick (fundo = correr)   |
| Pular         | Espaço / W / ↑           | Botão PULO                  |
| Atacar        | J ou botão esq. do mouse | Botão ATQ (segurar carrega o arco) |
| Interagir     | E                        | Botão E                     |
| Trocar arma   | Q                        | Botão Q                     |
| Inventário    | I                        | Botão 🎒 (topo)             |
| Pausar        | Esc ou P                 | Botão II (topo)             |

## Como testar

1. **Manual:** siga a fase 1 (tutorial embutido). Verifique: movimentação, pulo, dano
   (aproximar-se de um Vigia), abrir caixa com E, coletar a Espada, trocar arma com Q,
   checkpoint (restaura escudo e salva), chefe e portal de saída.
2. **Automático (opcional):** os testes de fumaça usados no desenvolvimento estão em
   Playwright — carregam o jogo, jogam a fase 1, forçam as fases 2–5, os 6 chefes e as
   3 partes da Serah, conferindo que não há erros de console. Exemplo mínimo:

```js
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => { throw e; });
await page.goto('http://localhost:8080');
// interaja via page.keyboard / page.touchscreen e inspecione window.Game
```

Objetos globais úteis no console do navegador: `Game.state`, `Game.world`,
`SaveSys.data`, `LEVELS`, `CFG.WEAPONS`.

## Como exportar para Android (e iOS)

O caminho recomendado é o [Capacitor](https://capacitorjs.com/):

```bash
npm init -y
npm install @capacitor/core @capacitor/cli
npx cap init "Horizon Centro de Tudo" "com.seuestudio.horizon" --web-dir horizon-centro-de-tudo
npx cap add android          # requer Android Studio + SDK
npx cap sync
npx cap open android         # compile/assine o APK/AAB no Android Studio
```

Para iOS (requer macOS/Xcode): `npx cap add ios && npx cap open ios`.

Dicas:
- Em `capacitor.config.json`, defina `"backgroundColor": "#0b1020"` e ative tela cheia
  paisagem no manifesto/projeto nativo (o jogo é 16:9 paisagem).
- A vibração usa `navigator.vibrate` (funciona em Android; no iOS é ignorada com segurança).
- Alternativa rápida sem loja: publique a pasta em qualquer hospedagem estática (é um PWA
  simples de tela cheia quando adicionado à tela inicial).

## Como adicionar uma arma

1. Em `js/config.js`, adicione a definição em `CFG.WEAPONS` e o id em `CFG.WEAPON_ORDER`:

```js
machado: {
  id: 'machado', nameKey: 'w_machado', descKey: 'w_machado_d',
  type: 'melee', dmg: 30, cd: 0.8, range: 60, rarity: 'raro', sfx: 'slash'
}
```

2. Adicione `w_machado` / `w_machado_d` em `js/i18n.js`.
3. (Opcional) desenhe o ícone em `Weapons.drawIcon` e a arma na mão em `Player.draw`.
4. Coloque-a no mundo: numa caixa (`content: {t:'weapon', id:'machado'}` em `levels.js`)
   ou como carga de um Carapaça (`cargo: {t:'weapon', id:'machado'}`).

Armas `type:'ranged'` precisam de `projSpeed`/`projType`; `ammo:'bullets'` consome munição;
`charge:true` habilita ataque carregado; `pierce:true` atravessa escudos parcialmente.

## Como adicionar um inimigo

1. Em `js/enemies.js`, crie uma classe que herda de `Enemy`:

```js
function Aranha(x, y, opts) {
  Enemy.call(this, 'aranha', x, y, opts);
  this.w = 30; this.h = 22; this.hp = this.maxHp = 25; this.dmg = 8;
}
Aranha.prototype = Object.create(Enemy.prototype);
Aranha.prototype.update = function (dt, world) {
  if (this.baseUpdate(dt, world)) return;   // física + timers
  // IA por estados: use this.state / this.setState('...') / this.stateT
  this.touchPlayer(world);                  // dano de contato
};
Aranha.prototype.draw = function (ctx) { /* desenho com canvas */ };
```

2. Registre no `switch` de `Enemies.create`.
3. Use nas fases: `{ type: 'aranha', x: 1200, y: 628 }` em `levels.js`.

Ganchos úteis da classe base: `damageMult(dir, info)` (bloqueio/vulnerabilidade),
`onDeath(world)` (derrubar carga), `dropTier` (recompensas), `facePlayer`, `distToPlayer`.
Chefes seguem o mesmo sistema (veja `bosses.js`) — só adicionam fases e `isBoss`.

## Como criar uma fase nova

Em `js/levels.js`, adicione um objeto ao array `LEVELS`, copiando uma fase existente:

- `terrain`: use `G(x1, x2)` (chão, topo em y=650), `B(x,y,w,h)` (bloco sólido) e
  `P(x,y,w)` (plataforma atravessável);
- `movers` (plataformas móveis) e `hazards` (lasers intermitentes) são opcionais;
- `crates`, `enemies`, `checkpoints`, `tutorials`;
- `bosses`: lista com `arena {x1,x2}` (a câmera trava na arena); o último com
  `final:true` encerra o jogo em vez de abrir o portal;
- `exitX`: posição do portal de saída;
- adicione `lvN_name`/`lvN_obj` (e histórias) em `i18n.js`.

O menu de seleção de fases e o salvamento se ajustam ao tamanho de `LEVELS` para as 5
fases atuais; para mais fases, ajuste o laço em `UI.drawLevelSelect` e os arrays
`completed`/`levelIntroSeen` em `save_system.js`.

## Como substituir imagens e sons

- **Gráficos:** toda a arte é desenhada por código (canvas), concentrada nos métodos
  `draw` de cada entidade e em `Scenery` (`levels.js`). Para usar sprites, carregue as
  imagens uma vez (ex.: `const img = new Image(); img.src='...'`) e troque o corpo do
  `draw` correspondente por `ctx.drawImage(...)` — as posições/hitboxes não mudam.
- **Sons:** os efeitos são sintetizados em `js/audio.js` (objeto `SFX`) e as músicas são
  padrões do sequenciador (`TRACKS`). Para usar arquivos finais, substitua cada função de
  `SFX` por reprodução de um `Audio`/`AudioBufferSourceNode` e troque `music()` por um
  `<audio loop>` — a interface pública (`AudioSys.sfx('nome')`, `AudioSys.music('nome')`)
  já está pronta para isso.

## Salvamento

Automático, em `localStorage` (`horizon_save_v1`): fase atual/desbloqueadas, fases
concluídas, armas, munição, células, moedas, sucata, configurações e progresso da
história. Salva ao concluir fase, abrir caixa importante, obter arma e tocar checkpoint.
"Apagar salvamento" fica em Configurações.

## Créditos

Jogo, arte, áudio e história 100% originais, criados para este projeto. Sem uso de
personagens, nomes, artes ou sons de terceiros.
