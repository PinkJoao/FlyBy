// =============================================================================
// sceneState: o jogo de uma cena do mestre como LOG de eventos (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O documento de jogo de uma cena (tabela `scenePlay`) no molde do play mode do jogador
//   (engine/playState): `{ sceneId, version, baseline, events, cursor }`; o estado é o baseline
//   com os eventos até o cursor, e desfazer, refazer e gravar são os mesmos de lá. O estado:
//   - `members`: um por monstro ou NPC em jogo, com o dano, o temporário, o ajuste do máximo,
//     as condições, os efeitos, a concentração e o gasto (`recharge:<seção>:<i>`, `day:<seção>:<i>`, `legendary`);
//   - `initiative`: a iniciativa de cada grupo, só enquanto o combate dura;
//   - `combat`: `{ on, round, turn }`, o turno pelo id do grupo;
//   - `scene`: as condições da própria cena pela chave (`{ name, source }`: luz, visão, terreno, um perigo do
//     ambiente) e os efeitos dela (`{ label, rounds?, startRound?, notes? }`: uma área de magia, um fenômeno);
//   - `attitudes`: a atitude de um grupo mudada durante o jogo (`friendly`, `indifferent`, `hostile`);
//   - `secrets`: os segredos da cena já achados, pelo id, com quem achou (`{ by: [nomes] }`; vazio = o grupo);
//   - `hazards`: as armadilhas e os perigos tocados, pelo id (`{ spotted: [nomes]|null, disarmed, triggered }`; vazio =
//     o grupo; `triggered` conta as vezes);
//   - `clock`: o relógio da cena em segundos; um efeito da cena posto fora do combate com duração leva
//     `endsAt` (o segundo do relógio em que acaba).
//   Os GRUPOS vêm do elenco da cena (sceneGroups): um grupo por monstro (com um membro por
//   cópia), um por NPC e um por jogador (sem membro: do jogador nada é guardado além da iniciativa).
//
// FUNÇÕES
//   num(n), clamp(n, lo, hi), cap(word), signed(n): números e textos.
//   Estado e documento
//     emptySceneState(), emptyMember(): o estado e o membro descansados.
//     placeKeys(order), clockOf(state, order, maxOf): os lugares e o relógio dos prazos (engine/until). endEffectOps(state, member, label): o fim
//       de um efeito e das condições que só ele trazia. overOps(state, groups, clock): o que o relógio acabou. brokenOps(state, member, temp): o que um
//       dano desfaz, com a forma que fica sem PV temporários. formOver(view, toTemp): a forma que acabou, em texto. joinEvents(event, more): dois cartões num só; joinTargets(a, b): o mesmo, de alvos diferentes;
//       togetherEvent(events, label): o mesmo feito a vários, com uma linha cada (oneLine), num Undo só.
//     applySceneOp(state, op), applySceneEvent(state, event): o redutor puro.
//     createSceneDoc(sceneId), normalizeSceneDoc(raw, sceneId), currentSceneState(doc).
//   Leitura
//     sceneGroups(scene, adventure, npcs): os grupos do elenco, na ordem do elenco. numbersFor(count, gone): os números dos membros.
//     memberOf(state, id), memberView(state, id, max): o membro e o PV atual.
//     defensesOf(stats): as defesas do bloco como listas de tipos (o formato do playHealth).
//     initiativeOrder(state, groups): as unidades com iniciativa, da maior para a menor (o grupo, ou um membro
//       que rola sozinho); memberLabel(group, member), memberName(groups, member): "Ogre 2".
//     turnMemberOf(state, unit, maxOf), turnSlots(state, order, maxOf), actsAtZero(stats), turnSlotIndex(state, slots, maxOf), slotName(slot):
//       a vez de cada membro de um grupo: o membro da vez, os lugares da vez em ordem (os de pé), o índice do
//       lugar da vez e o nome de quem age. orderPlaces(order): todos os lugares para mostrar (a lista, a faixa).
//     memberPlayState(view): o membro na forma do estado do play mode; creatureCatalog(stats): o catálogo mínimo
//       do bloco; memberEffective(stats, view): a CA, os deslocamentos e as defesas com os efeitos.
//     memberRollEffects(conditions, roll): as mesmas condições como efeitos do diálogo de rolagem do jogador.
//     rechargeKeys(stats): as ações e os grupos de conjuração com recarga, pela chave do gasto.
//   Eventos (o que a tela grava)
//     testEvent(opts): um teste de d20 (ataque, teste, salvaguarda, iniciativa) de um membro.
//     damageRollEvent(opts): a rolagem de dano de uma ação.
//     multiattackEvents(opts): os ataques de uma forma do Multiattack, um evento de ataque por rolagem.
//     saveBonusOf(stats, ability), memberSave(opts): o bônus de salvaguarda do bloco e a salvaguarda de um membro
//       contra uma CD, com as condições dele.
//     hurtEvent(opts): dano em um ou vários membros (o Hurt e o "Apply to").
//     healEvent(opts): cura, temporário ou máximo num membro.
//     markEvent(opts): uma condição ou um efeito posto ou tirado (o efeito com o modificador dele); incapacitates(name).
//     concentrationEvent(opts), concentrationSaveEvent(opts): começar ou terminar a concentração, e o save de CON;
//       endMemberConcentrationOps(state, member), concentratingOn(state, spell): o fim dela e quem se concentra em quê.
//     exhaustionEvent(opts): o nível da exaustão.
//     splitEvent(opts), rejoinEvent(opts): um membro sai do grupo na iniciativa, ou volta a ele.
//     joinCombatEvent(opts), leaveCombatEvent(opts): um grupo entra num combate já começado (reforços, a fase seguinte)
//       ou uma unidade sai da ordem.
//     carriedState(m), isFresh(m), carryOverEvent(opts): o que um NPC leva de uma cena a outra, o membro ainda
//       descansado, e o estado de outra cena gravado nesta.
//     spendEvent(opts), rechargeEvent(opts), legendaryEvent(opts): gastar e recuperar. legendaryOps(member, cost, once): o gasto de uma ação lendária.
//     castSpellEvent(opts): uma magia lançada (o uso, a concentração).
//     startCombatEvent(opts), nextTurnEvent(opts), endCombatEvent(opts): o combate.
//   combatSummary(opts): o resumo do fim (rodadas, quem caiu, o XP dividido, os PV dos NPCs); summaryLines(summary): as linhas
//     dele no card.
//     playerInitiativeEvent(opts): a iniciativa de um jogador mudada durante o combate; `reseat` ({ state, groups, bonus, maxOf }) refaz quem começa,
//     para quem rolou depois do começo não tirar a primeira rodada de ninguém. untouchedFight(doc): se ninguém agiu ainda.
//     sceneOf(state), sceneConditionEvent(opts), sceneEffectEvent(opts): as condições e os efeitos da própria cena. placesOf(state): os nomes das
//       condições dela, para o que o lugar faz nas rolagens (engine/surroundings).
//     playedOf(doc): quando a cena foi jogada pela última vez.
//     groupAttitude(state, group), isFoe(state, group), sideOf(state, unit), peopleOf(state, groups), attitudeEvent(opts): a atitude de um grupo
//       agora (a do jogo, ou a de entrada), se ele é inimigo, quem vai na seção People, e a troca dela.
//     INFLUENCE_CHECKS, influenceDc(raw), influenceMode(attitude), influenceEvent(opts), influenceFailures(doc, group): a ação
//       Influence do XPHB (as abordagens, a CD padrão do bloco, a vantagem pela atitude, o card e as abordagens que falharam).
//     secretFound(state, id), secretTally(state, secrets), secretEvent(opts), tableCheckEvent(opts) (o teste que o mestre pediu à mesa), snippet(text): um segredo achado (e por quem),
//       quantos foram achados, o card de achado, perdido ou escondido de novo, e o começo do texto para o rótulo.
//     hazardState(state, id), hazardCheckEvent(opts), hazardTriggerEvent(opts),
//       hazardResetEvent(opts), hazardRuleLines(hazard): uma armadilha ou um perigo agora, o card
//       de notar ou desarmar (com os totais ditos), o do disparo (sozinho ou dentro da rolagem de dano), o de voltar ao
//       começo, e a linha da salvaguarda. hazardValue(state, id, patch): o estado dele com o que mudou.
//       hazardRuleTags(hazard): as etiquetas do que ele tem (Spot, Disarm, a salvaguarda, o dano), da seção e do tile.
//     sceneClock(state), fmtClock(seconds), clockEndOps(state, seconds): o relógio da cena, o tempo escrito ("1 h 10 min") e
//       os ops do relógio que anda no fim de um combate, encerrando os efeitos vencidos.
//     LIGHTS, sceneLight(state), lightEvent(opts): a luz da cena (Bright, Dim, Dark) pelas condições Dim Light e
//       Darkness, e o card da troca.
//     playerNoteEvent(opts): o que um jogador fez, anotado pelo mestre (com o dano, a salvaguarda de cada monstro ou
//       NPC alvo e um efeito neles).
//     playerSaves(opts): as salvaguardas dos alvos do turno de um jogador, roladas antes de aplicar (a prévia mostra).
//     playerResultEvent(opts): o turno de um jogador aplicado alvo por alvo (`economy`, o gasto do turno que o rótulo
//     diz): o acerto, a salvaguarda, várias
//       linhas de dano com tipos e os efeitos no acerto ou na falha; `mode` 'heal' cura. Um alvo com `linked` false é um jogador no papel:
//      a linha diz o que lhe contar (TELL), e as condições e os efeitos ficam no lugar dele. lastPlayerDc(doc, player): a última CD anotada dele.
//     reactionOp(member): o gasto da reação. repeatSaveEvent(opts): a salvaguarda que um efeito repete no fim da vez; repeatSaveOutcome(opts), o que ela faz.
//     pendingConcentrationChecks(doc, state): os saves de concentração ainda pedidos. offTurnReminders(opts): o que lembrar
//       fora da vez (lendárias, reações, concentração, a salvaguarda que se repete).
//     coverOf(target): a cobertura que soma na CA e na salvaguarda de DES.
//     eventActors(event, groups): de quem é um card (quem age e quem é alvo: chaves de membro e ids de jogador), para o
//       filtro "All | <ator>" do histórico do combate. eventAbout(actors, unit, member): se o card é do ator.
//     turnEconomy(doc, groups): o que cada membro e cada jogador já gastou desde o começo da vez dele (ação, ação bônus,
//       reação), lido do histórico, para o marcador da página de combate. economyOf(event, groups): o gasto de
//       um card ([{ actor, kind }]); `lastKind` dá o gasto do ataque de mesma chave (o card de dano). keyParts(key, member):
//       o membro e a seção de uma chave "membro|seção:i".
//     creatureStandEvent(opts): o Stand up dela, que tira o Prone e gasta metade do Speed.
//     memberMoveLeft(view, speed), creatureMoveEvent(opts): o Move e o Dash de um monstro ou NPC na vez dele, como os do
//       jogador (os pés que sobram, e o card de andar ou correr, que gasta a ação no Dash); previousTurnEvent(opts): volta uma
//       vez na ordem.
//       playerKeys(targets): os ids dos jogadores entre os alvos (o `players` do card).
//
// DECISÕES E ARMADILHAS
//   - A atitude: o grupo entra com a do elenco (`group.attitude`, schema/adventure) e o jogo a muda pelo op
//     `attitude`, que guarda só a troca. É ela que monta a cena: inimigo é quem está Hostile (o tile Foes, o XP), e People é
//     quem não está, MAIS quem entrou não hostil e azedou (fica ali com "Roll initiative", não some da seção). Todos rolam
//     iniciativa ao começar o combate, aliado também; o XP do resumo do fim conta só quem caiu Hostile.
//   - A Influence: o jogador rola o teste do lado dele e diz o total; o mestre grava passou ou
//     falhou. A CD padrão é 15 ou a INT do bloco, a maior; a atitude dá vantagem (Friendly) ou desvantagem (Hostile), o que o
//     app LEMBRA ao mestre, sem rolar nada. O evento não tem op: a falha é lida de volta do histórico (influenceFailures),
//     como a CD do jogador (lastPlayerDc); o XPHB diz esperar 24 horas para tentar do mesmo jeito, e o app não conta o tempo.
//   - Os segredos: o jogador rola do lado dele e diz o total, como na Influence; o card guarda cada total contra
//     a CD e só quem passou entra em `by`. "Missed" grava o card sem op (ninguém achou, o mestre lembra quem tentou). O texto
//     do segredo não vai ao estado: o card leva o começo dele no rótulo, e o resto é da cena em Build.
//   - O card "Combat ends" leva o resumo em `payload.summary`. ATENÇÃO: `ended` no payload de um card de
//     combate é a LISTA dos efeitos que acabaram (o PlayHistory a percorre); um `ended: true` quebrava o histórico.
//   - O turno do jogador (playerResultEvent): o jogador rola o ataque e o dano do lado dele; o mestre diz por
//     alvo Hit, Miss ou Crit (o Crit só marca: o total do jogador já traz os dados dobrados). Cada linha de dano passa pelas
//     defesas do alvo À PARTE (um ogro resistente a trovão toma a arma inteira e metade do trovão); a metade da salvaguarda
//     vem antes da resistência, como no hurtEvent. A cobertura soma na CA (para o acerto pelo total) e na salvaguarda de
//     DES. Os efeitos só caem em quem foi atingido (Attack), falhou (Save) ou em todos (Damage, Effect); uma condição que
//     incapacita acaba a concentração do alvo. A Legendary Resistance (`lrKey` no resultado do alvo) gasta o uso e vale
//     como sucesso. As salvaguardas são roladas ANTES (playerSaves), para a prévia ser o que vai ser gravado.
//   - A fonte: um efeito pode levar `conditions` (as condições que ele põe, o Paralyzed do Hold Person) e
//     `concentrationOf`; o playerResultEvent põe as condições junto, e o fim da concentração (endMemberConcentrationOps)
//     tira o efeito E as condições dele. A concentração do jogador mora no membro com o id dele (`p:<id>`) só durante a
//     cena, como a iniciativa: `concentration` ({ name }) no playerResultEvent acaba a anterior (com o que
//     dependia dela) e começa a nova.
//   - As reações: cada membro tem UMA, gasta pela chave `reaction` (reactionOp) quando o mestre usa uma linha da
//     seção Reactions, uma magia de custo reação ou o ataque de oportunidade (o `ops` do testEvent, o `reaction` do
//     spendEvent, o custo do grupo no castSpellEvent); o nextTurnEvent devolve no começo da vez do membro. O jogador não
//     tem a reação guardada: o turno dele fora da vez é gravado com `reaction` ("Aria (reaction): Shield").
//   - O `concentration` do payload só é a lista de saves pedidos num dano; o cast grava `true` ali (pendingConcentrationChecks
//     lê só listas: um `true` quebrava a cena inteira).
//   - A salvaguarda que se repete mora no efeito (`repeat` { ability, dc }, `stage`): o offTurnReminders a lembra quando a vez
//     do alvo acaba, até um repeatSaveEvent desse efeito depois da troca de vez.
//   - A CD do jogador não é guardada nele: o evento leva `playerId` e `save`, e lastPlayerDc a lê de volta
//     do histórico desta cena.
//   - O redutor só aplica as operações que o evento leva; quem cria o evento lê o bloco (o máximo,
//     as defesas, as recargas). O replay não muda se o bloco mudar depois (como o playState).
//   - `hp` { member, damage, temp, max }: somas, com piso 0 no dano e no temporário; o criador prende
//     o dano ao máximo. `max` soma ao ajuste do máximo (`maxDelta`).
//   - `combat` com `on: false` esquece a iniciativa de todos (o número dos jogadores só vale no combate).
//   - Operação desconhecida é ignorada e o evento fica (carga), como no playState.
//   - Os cards usam os tipos de evento do PlayHistory do jogador (check, attack, damageRoll, damage,
//     heal, tempHp, condition, modifier, use, cast, combat) e três novos (recharge, legendary, note).
//   - O começo do turno de um grupo (E5): o nextTurnEvent rola a recarga de cada ação gasta e devolve as
//     ações lendárias de cada membro vivo, no mesmo evento (um desfazer desfaz tudo).
//   - As condições mudam a rolagem pelas CONDITIONS do play mode (engine/playEffects): o `includes`
//     (Paralyzed traz Incapacitated) é seguido; a Exhaustion ainda não tem conta aqui.
//   - Na iniciativa, o empate fica com quem tem o bônus maior, depois com a ordem do elenco.
//   - Os efeitos com mecânica: o op `effect` leva o MODIFICADOR do play mode (o de uma magia curada pelo
//     sourceModifier, ou o do painel do efeito próprio) e o membro o guarda em `modifiers` pelo nome; `exhaustion` é o
//     nível. As contas são as do jogador sobre o membro (memberPlayState): os testes pelo conditionEffects e
//     modifierEffects (o d4 do Bless, o -2 por nível de exaustão), a CA, os deslocamentos e as defesas pelo effectiveAc,
//     effectiveSpeeds e effectiveDefenses com um catálogo feito do bloco (o hurtEvent já usa a resistência de um efeito).
//     O efeito por rodadas sai no começo da rodada em que acaba (o nextTurnEvent), como no jogo. O evento antigo só
//     com o nome continua sendo um marcador sem conta.
//   - As condições e os efeitos da cena são marcas da cena inteira, sem conta nas rolagens: quem está dentro
//     da escuridão ou da área é posição, e posição o app não guarda; o mestre põe o efeito no membro quando vale. O efeito
//     com rodadas acaba no começo da rodada, como o de um membro. Um documento antigo sem `scene` lê o vazio (sceneOf).
//   - A magia lançada (castSpellEvent) gasta o pool do grupo, o uso da magia, a recarga ou as ações lendárias,
//     e o card diz a CD; a magia de dano sem ataque leva a chave do dano no card, que oferece "Roll damage".
//   - A concentração de um monstro ou NPC: `concentration` { name } no membro; um efeito posto em
//     QUALQUER membro pode depender dela (`concentrationOf` no modificador, a chave de quem se concentra), e o fim dela
//     tira esses efeitos no mesmo evento (endMemberConcentrationOps). Ela termina pelo botão, por uma nova, pelo save
//     de CON perdido, pelos PV a 0 e por uma condição que incapacita (o hurtEvent e o markEvent com o `state`). O dano
//     num membro concentrado traz a CD no card (`payload.concentration`), e o card oferece o save. Os jogadores não
//     têm concentração aqui (do jogador a cena só guarda a iniciativa).
//   - Um membro separado (M10) tem a iniciativa pela chave dele no mesmo mapa `initiative`: vira uma unidade
//     com turno próprio, e o grupo segue com os outros; o fim do combate esquece tudo, como a iniciativa.
//   - testEvent e damageRollEvent recebem as `options` do diálogo de rolagem do jogador: o modo (vantagem e
//     desvantagem somam às das condições, como no play mode), o bônus livre e os dados da mesa (`manual`), pelos
//     mesmos bonusParts, modeFlags e rngFor do engine/playActions. A parte fixa leva o nome que o jogo usa
//     (PART_LABEL), e o d20 em destaque a mostra. Com o diálogo, as condições chegam como efeitos já escolhidos
//     (`options.applied`, de memberRollEffects + applyEffects): o mestre pode desligar uma; sem ele (o atalho com Shift,
//     a iniciativa do começo do combate) valem todas (memberRollEffects).
//   - O Multiattack: uma forma do multiattackPlan vira um evento de ataque por rolagem, cada um com a chave
//     da ação (o "Roll damage" do card rola o dano dela). Um diálogo só serve a todos (vantagem, bônus, as condições);
//     os dados da mesa vão aos ataques em ordem, e o app rola os que faltarem. As ações sem ataque que a forma manda
//     usar ("and uses Beating Wings") vão numa linha do primeiro card: o mestre as usa à mão.
//   - Reforços e troca de fase: o startCombatEvent deixa de fora os grupos de `waiting`; o joinCombatEvent
//     põe um grupo na ordem com uma iniciativa rolada, dita ou a de outra unidade (`sameAs`, o empate fica com o maior
//     bônus e depois a ordem do elenco), e com `replaces` a outra sai e a vez passa a ele se era dela (um chefe que muda
//     de forma). O leaveCombatEvent tira a unidade e, se era a vez dela, passa à seguinte sem os começos de turno.
//   - O NPC entre cenas: o estado é por cena, então o NPC derrotado numa volta descansado na seguinte. O
//     carryOverEvent grava nesta cena a diferença para o estado de lá (dano, temporário, máximo, condições, exaustão),
//     num card "as in <cena>" com desfazer; os efeitos, a concentração e os gastos não viajam (são daquela luta).
//   - A salvaguarda de metade no "Log what they did": com `save` { ability, dc, onSave: 'half'|'none' }, cada
//     monstro ou NPC alvo rola a dele (memberSave: o bônus do bloco, as condições; Paralyzed falha a de DES) e o
//     hurtEvent aplica o dano de cada um pela salvaguarda dele (`t.save`), com a linha da rolagem antes da do dano.
//   - O ator de um card (eventActors) vem do que o card grava, sem ler o rótulo: o `member` de cada op, o grupo
//     das ops `initiative` e `attitude`, e no payload `member`, `source` (quem causou o dano do "Apply to"), `playerId`,
//     `turn`, `targets`, `players` (os jogadores alvo), a concentração pedida e o membro do `attackKey`; o `player` e o da
//     Influence (um nome) viram o id do jogador pelo nome. Só quando nada disso existe (um card gravado antes destas
//     marcas) o rótulo serve, pelo nome mais longo de um membro, grupo ou jogador no começo dele. Os cards da cena
//     (segredo, armadilha, relógio, a luz e as condições da cena) e o "Combat starts" (a iniciativa de todos) não são de
//     ninguém: ficam só no "All".
//   - O marcador de gasto (turnEconomy) não limita nada: só lê. A janela de cada ator começa na última vez dele
//     (a op `combat` com `turn` na unidade dele: o membro separado ou o grupo; o jogador pelo id) ou no "Combat starts",
//     o que vier depois; a ação e o bônus se renovam na vez, como a reação. O gasto vem do `economy` do card
//     (o turno do jogador, e o ataque, o Use e a magia do monstro), da op da reação (o ataque de
//     oportunidade grava a chave de uma ação, mas gasta a reação), ou, nos cards antigos, da seção da chave (`actions`,
//     `bonus`, `reactions`); o card de dano segue o ataque de mesma chave na janela. Lendária, traço e ação livre não marcam.
//   - O movimento da criatura mora no `spent` do membro (`move` em pés e `dash` em vezes, pelas ops `spend`), e o
//     começo da vez dela (nextTurnEvent) os devolve, como a reação. O card é do tipo `move`, não `combat`: o offTurnReminders
//     e o turnEconomy acham a última vez pelo card `combat`. O Dash grava `economy: 'action'` (o marcador da ação).
//   - Voltar uma vez (previousTurnEvent) só muda a vez e a rodada (a do primeiro para o último desce uma rodada; na
//     rodada 1 do primeiro não há para onde voltar). Não desfaz o que a vez seguinte já devolveu: para isso há o desfazer. O
//     card leva `back`, e o turnEconomy não o conta como começo de vez: quem volta a agir guarda o que já gastou.
//   - A vez é de cada membro: o grupo divide a iniciativa, mas o Next turn passa de "Giant Boar
//     1" a "Giant Boar 2" antes do lugar seguinte, pulando quem caiu. O estado guarda o membro em `combat.member` (a op
//     `combat` com `member`; a op que muda a vez sem ele o zera e turnMemberOf cai no primeiro de pé, o que vale também para
//     os documentos de antes). O começo da vez (a recarga, a reação, as lendárias, o movimento) é só do membro que começa, e o
//     turnEconomy conta a vez pela chave do membro. O membro que toma iniciativa própria na vez dele leva a vez junto.
// -----------------------------------------------------------------------------

import { SURPRISED } from './situation';
import { isOver, leaveText, timedEffect } from './until';
import { firstOnly, revealed } from './hiding';
import { zoneReminders, zonesEndOps } from './zones';
import { FALLS, flierOf, placeLines, placeReminders } from './surroundings';
import { abilityName } from './abilityNames';
import { d20Test, rollFormula, rollParts } from './dice';
import { adjustDamage, concentrationDc, saveDamage, traitFor } from './playHealth';
import {
  CONDITIONS, applyEffects, conditionEffects, conditionId, effectiveAc, effectiveDefenses, effectiveSpeeds, modifierEffects,
} from './playEffects';
import { makeEvent } from './playState';
import { spellRecharges } from './creatureSpells';
import { plainName } from './creatureTurn';
import { attackSteps } from './multiattack';
import { bonusParts, d20Options, rngFor } from './playActions';
import { ATTITUDES, attitudeOf as entryAttitude, talkOf } from '../schema/adventure';

const PART_LABEL = { attack: 'Attack', save: 'Save bonus', check: 'Modifier', initiative: 'Initiative bonus' };

/** O efeito que só vale para o próximo ataque contra o alvo. */
const NEXT_HIT = 'Guiding Bolt';

export const SCENE_DOC_VERSION = 1;
/** O fim da linha de um jogador que não está ligado. */
export const TELL = 'Not connected: tell them';

const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const cap = (word) => String(word ?? '').replace(/^./, (c) => c.toUpperCase());
const signed = (n) => (n >= 0 ? `+${n}` : String(n));

/** O estado de uma cena sem nada jogado. */
export function emptySceneState() {
  return { members: {}, initiative: {}, combat: { on: false, round: 0, turn: null }, scene: { conditions: {}, effects: [] }, attitudes: {}, secrets: {}, hazards: {}, clock: 0 };
}

/** Um membro sem dano, sem marcas e sem gasto. */
export function emptyMember() {
  return { damage: 0, temp: 0, maxDelta: 0, conditions: [], effects: [], modifiers: [], exhaustion: 0, concentration: null, spent: {} };
}

/** O membro no estado (o vazio se ainda não foi tocado). */
export function memberOf(state, id) {
  return { ...emptyMember(), ...(state.members?.[id] ?? {}) };
}

/** O redutor: aplica uma operação e devolve o estado novo. */
export function applySceneOp(state, op) {
  if (!op || typeof op !== 'object') return state;
  const withMember = (id, fn) => ({ ...state, members: { ...state.members, [id]: fn(memberOf(state, id)) } });
  switch (op.op) {
    case 'hp':
      return withMember(op.member, (m) => ({
        ...m,
        damage: Math.max(0, m.damage + num(op.damage)),
        temp: Math.max(0, m.temp + num(op.temp)),
        maxDelta: m.maxDelta + num(op.max),
      }));
    case 'condition':
    case 'effect': {
      const field = op.op === 'condition' ? 'conditions' : 'effects';
      return withMember(op.member, (m) => {
        const next = {
          ...m,
          [field]: op.on ? [...m[field].filter((x) => x !== op.name), op.name] : m[field].filter((x) => x !== op.name),
        };
        if (field === 'effects') {
          const rest = m.modifiers.filter((x) => x.label !== op.name);
          next.modifiers = op.on && op.modifier ? [...rest, { ...op.modifier, label: op.name }] : rest;
          const left = m.modifiers.find((x) => x.label === op.name && x.form);
          if (op.on && op.modifier?.form) next.temp = Math.max(m.temp, num(op.modifier.form.temp));
          else if (left && !op.on) next.temp = 0;
        }
        if (field === 'conditions') {
          next.until = { ...(m.until ?? {}) };
          if (op.on && op.until) next.until[op.name] = op.until;
          else delete next.until[op.name];
        }
        if (field === 'conditions' && conditionId(op.name) === 'exhaustion') next.exhaustion = op.on ? Math.max(1, m.exhaustion) : 0;
        return next;
      });
    }
    case 'exhaustion':
      return withMember(op.member, (m) => {
        const level = clamp(Math.floor(num(op.level)), 0, 6);
        const others = m.conditions.filter((x) => conditionId(x) !== 'exhaustion');
        return { ...m, exhaustion: level, conditions: level ? [...others, 'Exhaustion'] : others };
      });
    case 'concentration':
      return withMember(op.member, (m) => ({ ...m, concentration: op.value?.name ? { name: String(op.value.name) } : null }));
    case 'spend':
      return withMember(op.member, (m) => {
        const left = Math.max(0, num(m.spent[op.key]) + num(op.amount ?? 1));
        const spent = { ...m.spent };
        if (left) spent[op.key] = left;
        else delete spent[op.key];
        return { ...m, spent };
      });
    case 'restore':
      return withMember(op.member, (m) => {
        const spent = { ...m.spent };
        delete spent[op.key];
        return { ...m, spent };
      });
    case 'initiative': {
      const initiative = { ...state.initiative };
      if (op.value == null) delete initiative[op.group];
      else initiative[op.group] = num(op.value);
      return { ...state, initiative };
    }
    case 'sceneCondition': {
      const conditions = { ...(state.scene?.conditions ?? {}) };
      const id = conditionId(op.name);
      if (op.on) conditions[id] = { name: String(op.name), source: op.source ?? null, at: sceneClock(state) };
      else delete conditions[id];
      return { ...state, scene: { ...sceneOf(state), conditions } };
    }
    case 'sceneEffect': {
      const rest = sceneOf(state).effects.filter((e) => e.label !== op.name);
      const effects = op.on ? [...rest, { ...(op.effect ?? {}), label: String(op.name) }] : rest;
      return { ...state, scene: { ...sceneOf(state), effects } };
    }
    case 'attitude': {
      const attitudes = { ...(state.attitudes ?? {}) };
      if (ATTITUDES.includes(op.value)) attitudes[op.group] = op.value;
      else delete attitudes[op.group];
      return { ...state, attitudes };
    }
    case 'secret': {
      const secrets = { ...(state.secrets ?? {}) };
      if (op.found) secrets[op.id] = { by: Array.isArray(op.by) ? [...op.by] : [] };
      else delete secrets[op.id];
      return { ...state, secrets };
    }
    case 'hazard': {
      const hazards = { ...(state.hazards ?? {}) };
      if (op.value && typeof op.value === 'object') hazards[op.id] = { ...op.value };
      else delete hazards[op.id];
      return { ...state, hazards };
    }
    case 'clock':
      return { ...state, clock: Math.max(0, num(state.clock) + num(op.add)) };
    case 'combat': {
      const combat = { ...state.combat };
      for (const k of ['on', 'round', 'turn', 'member']) if (k in op) combat[k] = op[k];
      if ('turn' in op && !('member' in op)) combat.member = null;
      return { ...state, combat, ...(op.on === false ? { initiative: {} } : {}) };
    }
    default:
      return state;
  }
}

/** As condições e os efeitos da própria cena (o vazio num documento antigo). */
export function sceneOf(state) {
  return { conditions: { ...(state?.scene?.conditions ?? {}) }, effects: [...(state?.scene?.effects ?? [])] };
}

/** Os nomes das condições da cena. */
export const placesOf = (state) => Object.values(state?.scene?.conditions ?? {}).map((c) => c.name);

/** Uma condição da cena (luz, visão, terreno, um perigo do ambiente) posta (`on`) ou tirada. */
export function sceneConditionEvent({ name, source = null, on, now = new Date() }) {
  return makeEvent('condition', {
    label: on ? `Scene: ${name}` : `Scene: ${name} ended`,
    ops: [{ op: 'sceneCondition', name, source, on }],
    payload: { lines: on && placeLines(name).length ? placeLines(name) : [on ? 'Added to the scene' : 'Removed from the scene'], scene: true },
  }, now);
}

/**
 * Um efeito da cena (uma área de magia, um fenômeno) posto ou tirado; com `rounds` em combate, acaba sozinho.
 * @param {{ name: string, on: boolean, rounds?: number|null, notes?: string[], combat?: object|null, now?: Date }} opts
 */
export function sceneEffectEvent({ name, on, rounds = null, notes = [], combat = null, clock = 0, now = new Date() }) {
  const inCombat = !!combat?.on;
  const timed = on && rounds ? (inCombat ? { rounds, startRound: combat.round } : { endsAt: num(clock) + rounds * ROUND_SECONDS }) : {};
  const first = !on ? 'Removed from the scene'
    : !rounds ? 'Added to the scene'
      : inCombat ? `${rounds} round${rounds === 1 ? '' : 's'}` : `Lasts ${fmtClock(rounds * ROUND_SECONDS)}`;
  return makeEvent('modifier', {
    label: on ? `Scene: ${name}` : `Scene: ${name} ended`,
    ops: [{ op: 'sceneEffect', name, on, ...(on ? { effect: { ...timed, ...(notes.length ? { notes } : {}) } } : {}) }],
    payload: { lines: [first], scene: true },
  }, now);
}

/** Um round tem 6 segundos (XPHB). */
const ROUND_SECONDS = 6;

/** O relógio da cena, em segundos. */
export function sceneClock(state) {
  return Math.max(0, num(state?.clock));
}

/** Um tempo escrito: "18 s", "2 min 30 s", "1 h 10 min" (os segundos só abaixo de dez minutos). */
export function fmtClock(seconds) {
  const t = Math.max(0, Math.round(num(seconds)));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const parts = [h ? `${h} h` : '', m ? `${m} min` : '', sec && t < 600 ? `${sec} s` : ''].filter(Boolean);
  return parts.length ? parts.join(' ') : '0 min';
}

/**
 * Os ops e as linhas do relógio que anda `seconds`: os efeitos da cena que vencem acabam. No fim de um combate
 * (`combatRound`), o que faltava de um efeito contado em rounds vira tempo no relógio.
 */
export function clockEndOps(state, seconds, combatRound = null) {
  const after = sceneClock(state) + Math.max(0, num(seconds));
  const ops = [{ op: 'clock', add: Math.max(0, num(seconds)) }];
  const lines = [];
  for (const e of sceneOf(state).effects) {
    if (combatRound != null && e.rounds && e.startRound != null) {
      const left = e.startRound + e.rounds - combatRound;
      const rest = { ...e };
      delete rest.rounds;
      delete rest.startRound;
      ops.push({ op: 'sceneEffect', name: e.label, on: true, effect: { ...rest, endsAt: after + Math.max(0, left) * ROUND_SECONDS } });
    } else if (e.endsAt != null && e.endsAt <= after) {
      ops.push({ op: 'sceneEffect', name: e.label, on: false });
      lines.push(`Scene: ${e.label} ended`);
    }
  }
  return { ops, lines, after };
}

/** As três luzes da cena e a condição do XPHB de cada uma (Bright é a ausência das outras duas). */
export const LIGHTS = [
  { value: 'bright', label: 'Bright', condition: null },
  { value: 'dim', label: 'Dim', condition: 'Dim Light' },
  { value: 'dark', label: 'Dark', condition: 'Darkness' },
];

/** A luz da cena agora, pelas condições dela: 'dark', 'dim' ou 'bright'. */
export function sceneLight(state) {
  const on = sceneOf(state).conditions;
  for (const l of [...LIGHTS].reverse()) if (l.condition && on[conditionId(l.condition)]) return l.value;
  return 'bright';
}

/** A troca da luz da cena: tira as outras condições de luz e põe a escolhida; `note` é a linha curta da regra. */
export function lightEvent({ state, light, note = null, now = new Date() }) {
  const on = sceneOf(state).conditions;
  const chosen = LIGHTS.find((l) => l.value === light) ?? LIGHTS[0];
  const ops = [];
  for (const l of LIGHTS) {
    if (!l.condition) continue;
    const has = !!on[conditionId(l.condition)];
    if (l === chosen && !has) ops.push({ op: 'sceneCondition', name: l.condition, source: 'XPHB', on: true });
    if (l !== chosen && has) ops.push({ op: 'sceneCondition', name: l.condition, on: false });
  }
  return makeEvent('condition', {
    label: `Light: ${chosen.label}`,
    ops,
    payload: { lines: [note ?? (chosen.condition ? chosen.condition : 'Bright light: everyone sees normally')], scene: true },
  }, now);
}

/** A atitude de um grupo agora: a mudada no jogo, ou a de entrada (o jogador não tem). */
export function groupAttitude(state, group) {
  if (!group || group.kind === 'player') return null;
  return state?.attitudes?.[group.id] ?? group.attitude ?? (group.kind === 'monster' ? 'hostile' : 'indifferent');
}

/** Um monstro ou NPC hostil agora. */
export function isFoe(state, group) {
  return groupAttitude(state, group) === 'hostile';
}

/** O lado de alguém na mesa, para a borda do retrato: 'ally' (jogador ou amistoso), 'foe' (hostil), ou null. */
export function sideOf(state, unit) {
  if (unit?.kind === 'player') return 'ally';
  return { friendly: 'ally', hostile: 'foe' }[groupAttitude(state, unit && { ...unit, id: unit.groupId ?? unit.id })] ?? null;
}

/** Quem vai na seção People: quem não está hostil, e quem entrou não hostil e azedou. */
export function peopleOf(state, groups) {
  return groups.filter((g) => g.kind !== 'player' && !g.owner && (!isFoe(state, g) || groupAttitude(null, g) !== 'hostile'));
}

/** A troca de atitude de um grupo. */
export function attitudeEvent({ state, group, value, now = new Date() }) {
  const from = groupAttitude(state, group);
  return makeEvent('attitude', {
    label: `${group.name}: ${cap(from)} to ${cap(value)}`,
    ops: [{ op: 'attitude', group: group.id, value }],
    payload: { lines: [value === 'hostile' ? 'Now a foe' : from === 'hostile' ? 'No longer a foe' : 'Attitude changed'], attitude: { from, to: value } },
  }, now);
}

/** As abordagens da Influence (a tabela Influence Checks do XPHB): a perícia e o que ela é. */
export const INFLUENCE_CHECKS = [
  { skill: 'Persuasion', what: 'Persuading a creature that understands you' },
  { skill: 'Deception', what: 'Deceiving a creature that understands you' },
  { skill: 'Intimidation', what: 'Intimidating a creature' },
  { skill: 'Performance', what: 'Amusing a creature' },
  { skill: 'Animal Handling', what: 'Gently coaxing a Beast or Monstrosity' },
];

/** A CD padrão da Influence: 15 ou a Inteligência da criatura, a maior. */
export function influenceDc(raw) {
  return Math.max(15, Math.trunc(num(raw?.int)));
}

/** A vantagem ou a desvantagem do teste pela atitude (Friendly e Hostile no glossário do XPHB), ou null. */
export function influenceMode(attitude) {
  return attitude === 'friendly' ? 'advantage' : attitude === 'hostile' ? 'disadvantage' : null;
}

/**
 * Uma tentativa de Influence: quem tentou, a abordagem, a CD, o total dito (se houver) e se passou.
 * @param {{ group: object, player: string, skill: string, dc: number, total?: number|null, success: boolean, now?: Date }} opts
 */
export function influenceEvent({ group, player, skill, dc, total = null, success, now = new Date() }) {
  const roll = `${skill}${total == null ? '' : ` ${total}`} vs DC ${dc}`;
  return makeEvent('influence', {
    label: `${player ? `${player}: ` : ''}Influence ${group.name}`,
    ops: [],
    payload: {
      lines: [roll, success ? 'Succeeded: they do as urged' : 'Failed: wait 24 hours before trying this way again'],
      influence: { group: group.id, skill, dc, total, success, ...(player ? { player } : {}) },
    },
  }, now);
}

/** As abordagens que falharam com um grupo nesta cena (lidas do histórico até o cursor), sem repetir. */
export function influenceFailures(doc, group) {
  const failed = [];
  for (const e of (doc?.events ?? []).slice(0, doc?.cursor ?? 0)) {
    const inf = e.payload?.influence;
    if (!inf || inf.group !== group.id) continue;
    const rest = failed.filter((s) => s !== inf.skill);
    failed.splice(0, failed.length, ...(inf.success ? rest : [...rest, inf.skill]));
  }
  return failed;
}

/** Um segredo achado (`{ by }`), ou null. */
export function secretFound(state, id) {
  return state?.secrets?.[id] ?? null;
}

/** Quantos segredos da cena já foram achados. */
export function secretTally(state, secrets) {
  return { found: (secrets ?? []).filter((x) => secretFound(state, x.id)).length, total: (secrets ?? []).length };
}

/** O começo de um texto, numa linha, para um rótulo. */
export function snippet(text, max = 48) {
  const line = String(text ?? '').split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? '';
  if (!line) return 'a secret';
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/**
 * Um segredo achado, perdido (ninguém passou) ou escondido de novo, com os totais ditos contra a CD.
 * @param {{ secret: object, outcome: 'found'|'missed'|'hidden', by?: string[], checks?: { player: string, total: number }[],
 *   fromName?: string|null, now?: Date }} opts
 */
export function secretEvent({ secret, outcome, by = [], checks = [], fromName = null, now = new Date() }) {
  const lines = checks.map((c) => `${c.player}: ${secret.skill} ${c.total} vs DC ${secret.dc}, ${c.total >= secret.dc ? 'found it' : 'missed it'}`);
  if (outcome === 'found') {
    if (fromName) lines.push(`From ${fromName}`);
    if (!checks.length || !by.length) lines.push(by.length ? `Found by ${by.join(', ')}` : 'Found by the party');
  } else if (outcome === 'hidden') lines.push('Not found after all');
  const verb = { found: 'Found', missed: 'Missed', hidden: 'Hidden again' }[outcome];
  return makeEvent('secret', {
    label: `${verb}: ${snippet(secret.text)}`,
    ops: outcome === 'missed' ? [] : [{ op: 'secret', id: secret.id, found: outcome === 'found', by }],
    payload: { lines, secret: { id: secret.id, outcome, by } },
  }, now);
}

/** Um teste que o mestre pediu à mesa, com os totais; null sem nenhum. */
export function tableCheckEvent({ skill, dc = null, checks, now = new Date() }) {
  if (!checks.length) return null;
  const lines = checks.map((c) => `${c.player}: ${c.total}${dc == null ? '' : c.total >= dc ? ', makes it' : ', does not'}`);
  return makeEvent('note', { label: `${skill} check${dc == null ? '' : `, DC ${dc}`}`, ops: [], payload: { lines } }, now);
}

/** Uma armadilha ou um perigo agora (`{ spotted, disarmed, triggered }`), ou null se nada aconteceu com ele. */
export function hazardState(state, id) {
  return state?.hazards?.[id] ?? null;
}

const hazardValue = (state, id, patch) => ({ spotted: null, disarmed: false, triggered: 0, ...(hazardState(state, id) ?? {}), ...patch });

/** As etiquetas do que a armadilha tem: Spot, Disarm, a salvaguarda e o dano. */
export function hazardRuleTags(h) {
  return [
    ...(h.spot ? [`Spot: ${h.spot.skill} DC ${h.spot.dc}`] : []),
    ...(h.kind === 'trap' ? [h.disarm ? `Disarm: ${h.disarm.skill} DC ${h.disarm.dc}` : 'Disarm: no check'] : []),
    ...(h.save ? [`DC ${h.save.dc} ${h.save.ability} save`] : []),
    ...(h.damage.length ? [h.damage.map((d) => `${d.formula} ${d.type}`).join(' + ')] : []),
  ];
}

/** As linhas do que pega quem está no caminho: a salvaguarda (o jogador rola a dele). */
export function hazardRuleLines(hazard) {
  const lines = [];
  if (hazard.save) lines.push(`Each creature caught: DC ${hazard.save.dc} ${hazard.save.ability} save`);
  return lines;
}

/**
 * Notar ou desarmar uma armadilha, com os totais ditos contra a CD; sem teste no desarme, só "Disarmed".
 * @param {{ state: object, hazard: object, what: 'spot'|'disarm', outcome: 'pass'|'fail', by?: string[],
 *   checks?: { player: string, total: number }[], now?: Date }} opts
 */
export function hazardCheckEvent({ state, hazard, what, outcome, by = [], checks = [], now = new Date() }) {
  const rule = what === 'spot' ? hazard.spot : hazard.disarm;
  const words = what === 'spot' ? ['spotted it', 'missed it'] : ['disarmed it', 'failed'];
  const lines = rule ? checks.map((c) => `${c.player}: ${rule.skill} ${c.total} vs DC ${rule.dc}, ${c.total >= rule.dc ? words[0] : words[1]}`) : [];
  const pass = outcome === 'pass';
  if (pass && (!checks.length || !by.length)) lines.push(`${what === 'spot' ? 'Spotted' : 'Disarmed'} by ${by.length ? by.join(', ') : 'the party'}`);
  const verb = what === 'spot' ? (pass ? 'Spotted' : 'Not spotted') : (pass ? 'Disarmed' : 'Failed to disarm');
  const patch = what === 'spot' ? { spotted: [...by] } : { disarmed: true, spotted: hazardState(state, hazard.id)?.spotted ?? [...by] };
  return makeEvent('hazard', {
    label: `${verb}: ${hazard.name}`,
    ops: pass ? [{ op: 'hazard', id: hazard.id, value: hazardValue(state, hazard.id, patch) }] : [],
    payload: { lines, hazard: { id: hazard.id, what, outcome, by } },
  }, now);
}

/**
 * Uma armadilha disparada ou um perigo que pega alguém: conta a vez e diz a salvaguarda; com `roll` (a rolagem de dano
 * já feita), o card é o dela, com o "Apply to" da cena.
 * @param {{ state: object, hazard: object, roll?: object|null, now?: Date }} opts
 */
export function hazardTriggerEvent({ state, hazard, roll = null, now = new Date() }) {
  const triggered = (hazardState(state, hazard.id)?.triggered ?? 0) + 1;
  const ops = [{ op: 'hazard', id: hazard.id, value: hazardValue(state, hazard.id, { triggered }) }];
  const lines = hazardRuleLines(hazard);
  const label = `${hazard.kind === 'trap' ? 'Triggered' : 'Caught by'}: ${hazard.name}`;
  if (roll) return { ...roll, label, ops, payload: { ...roll.payload, lines: [...lines, ...(roll.payload?.lines ?? [])], hazard: { id: hazard.id, what: 'trigger' } } };
  return makeEvent('hazard', { label, ops, payload: { lines, hazard: { id: hazard.id, what: 'trigger' } } }, now);
}

/** Uma armadilha ou um perigo de volta ao começo (escondido, armado, sem disparo). */
export function hazardResetEvent({ hazard, now = new Date() }) {
  return makeEvent('hazard', {
    label: `Reset: ${hazard.name}`,
    ops: [{ op: 'hazard', id: hazard.id, value: null }],
    payload: { lines: ['Hidden and armed again'], hazard: { id: hazard.id, what: 'reset' } },
  }, now);
}

/** Aplica todas as operações de um evento. */
export function applySceneEvent(state, event) {
  return (event?.ops ?? []).reduce(applySceneOp, state);
}

/** Um documento de jogo novo para a cena. */
export function createSceneDoc(sceneId) {
  return { sceneId, version: SCENE_DOC_VERSION, baseline: emptySceneState(), events: [], cursor: 0 };
}

/** Coerção defensiva de um documento salvo (ou ausente). */
export function normalizeSceneDoc(raw, sceneId) {
  if (!raw || typeof raw !== 'object') return createSceneDoc(sceneId);
  const b = raw.baseline && typeof raw.baseline === 'object' ? raw.baseline : {};
  const base = emptySceneState();
  const baseline = {
    members: b.members && typeof b.members === 'object' ? { ...b.members } : {},
    initiative: b.initiative && typeof b.initiative === 'object' ? { ...b.initiative } : {},
    combat: { ...base.combat, ...(b.combat && typeof b.combat === 'object' ? b.combat : {}) },
    scene: sceneOf(b),
    attitudes: b.attitudes && typeof b.attitudes === 'object' ? { ...b.attitudes } : {},
    secrets: b.secrets && typeof b.secrets === 'object' ? { ...b.secrets } : {},
    hazards: b.hazards && typeof b.hazards === 'object' ? { ...b.hazards } : {},
    clock: Math.max(0, num(b.clock)),
  };
  const events = Array.isArray(raw.events) ? raw.events.filter((e) => e && typeof e === 'object') : [];
  const cursor = clamp(Number.isInteger(raw.cursor) ? raw.cursor : events.length, 0, events.length);
  return { sceneId: raw.sceneId ?? sceneId, version: SCENE_DOC_VERSION, baseline, events, cursor };
}

/** O estado no cursor. */
export function currentSceneState(doc) {
  return doc.events.slice(0, doc.cursor).reduce(applySceneEvent, doc.baseline);
}

/** Quando algo foi registrado nesta cena pela última vez, e a rodada do combate que ficou aberto; null se nada foi jogado. */
export function playedOf(doc) {
  const last = doc?.events?.[(doc.cursor ?? 0) - 1];
  if (!last?.at) return null;
  const { on, round } = currentSceneState(doc).combat;
  return { at: last.at, round: on ? round : null };
}

/**
 * Os grupos da cena: os jogadores do grupo da aventura, os NPCs e os monstros do elenco.
 * @returns {{ id: string, kind: 'player'|'npc'|'monster', name: string, ref: object|string, members: string[] }[]}
 */
export function sceneGroups(scene, adventure, npcs = []) {
  const groups = (adventure?.party ?? []).map((p) => ({ id: `p:${p.id}`, kind: 'player', name: p.name || 'Unnamed player', ref: p.id, level: p.level ?? null, characterId: p.characterId ?? null, img: p.img ?? null, members: [] }));
  for (const p of scene?.participants ?? []) {
    if (p.kind === 'npc') {
      const npc = npcs.find((n) => n.id === p.ref);
      if (!npc) continue;
      const id = `n:${npc.id}`;
      groups.push({ id, kind: 'npc', name: npc.name || npc.creature?.name || 'Unnamed NPC', ref: npc.creature, ...(npc.block ? { block: npc.block } : {}), npcId: npc.id, notes: npc.notes ?? '', img: npc.img ?? null, hideArt: !!npc.hideArt, attitude: entryAttitude(p), talk: talkOf(p), members: [`${id}#1`] });
    } else if (p.kind === 'monster') {
      const id = `m:${p.ref.name}|${p.ref.source}`;
      const count = Math.max(1, num(p.count) || 1);
      const kept = adventure?.monsters?.find((m) => m.name === p.ref.name && m.source === p.ref.source);
      groups.push({ id, kind: 'monster', name: p.ref.name, ref: p.ref, notes: kept?.notes ?? '', img: kept?.img ?? null, hideArt: !!kept?.hideArt, attitude: entryAttitude(p), talk: talkOf(p), members: numbersFor(count, p.gone).map((n) => `${id}#${n}`) });
    }
  }
  return groups;
}

/** Os números dos membros de um grupo: os primeiros `count` que não saíram dele (`gone`). */
function numbersFor(count, gone = []) {
  const out = [];
  for (let n = 1; out.length < count; n += 1) if (!gone.includes(n)) out.push(n);
  return out;
}

/** O PV de um membro: atual, máximo e temporário, e se caiu. */
export function memberView(state, id, baseMax) {
  const m = memberOf(state, id);
  const max = Math.max(0, num(baseMax) + m.maxDelta);
  const current = clamp(max - m.damage, 0, max);
  return { ...m, current, max, down: max > 0 && current === 0 };
}

/** As defesas do bloco como listas de tipos; uma defesa condicional entra pelos tipos que nomeia. */
export function defensesOf(stats) {
  const flat = (list, key) => (list ?? []).flatMap((x) => (typeof x === 'string' ? [x] : flat(x?.[key], key)));
  const d = stats?.defenses ?? {};
  return {
    resist: [...new Set(flat(d.resist, 'resist').map((t) => t.toLowerCase()))],
    immune: [...new Set(flat(d.immune, 'immune').map((t) => t.toLowerCase()))],
    vulnerable: [...new Set(flat(d.vulnerable, 'vulnerable').map((t) => t.toLowerCase()))],
  };
}

/**
 * A ordem do combate: os grupos com iniciativa, da maior para a menor.
 * @param {object} state
 * @param {{ id: string }[]} groups
 * @param {Record<string, number>} [bonus] o bônus de iniciativa de cada grupo, para o empate.
 */
export function initiativeOrder(state, groups, bonus = {}) {
  const ini = state.initiative ?? {};
  const at = new Map(groups.map((g, i) => [g.id, i]));
  const units = [];
  for (const g of groups) {
    const members = g.members ?? [];
    for (const m of members) {
      if (ini[m] != null) units.push({ ...g, id: m, groupId: g.id, name: memberLabel(g, m), members: [m], all: members, split: true });
    }
    const rest = members.filter((m) => ini[m] == null);
    if (ini[g.id] != null && (g.kind === 'player' || rest.length)) {
      const name = rest.length === 1 && members.length > 1 ? memberLabel(g, rest[0]) : g.name;
      units.push({ ...g, groupId: g.id, name, members: rest, all: members });
    }
  }
  return units.sort((a, b) => ini[b.id] - ini[a.id]
    || num(bonus[b.groupId]) - num(bonus[a.groupId])
    || at.get(a.groupId) - at.get(b.groupId)
    || (a.split ? 1 : 0) - (b.split ? 1 : 0));
}

/** O nome de um membro pela chave, procurando o grupo dele. */
function memberName(groups, member) {
  const g = groups.find((x) => (x.members ?? []).includes(member));
  return g ? memberLabel(g, member) : member;
}

/** O nome de um membro ("Ogre 2"; o do grupo quando ele está sozinho). */
export function memberLabel(group, member) {
  const all = group.all ?? group.members ?? [];
  return all.length > 1 ? `${group.name} ${String(member).match(/#(\d+)$/)?.[1] ?? all.indexOf(member) + 1}` : group.name;
}

/** O membro de um grupo cuja vez é agora (null para o jogador): o gravado, senão o primeiro de pé. */
export function turnMemberOf(state, unit, maxOf = (u) => u.max) {
  if (!unit || unit.kind === 'player') return null;
  const m = state?.combat?.member;
  if (m && unit.members.includes(m)) return m;
  return unit.members.find((x) => !memberView(state, x, maxOf(unit)).down) ?? unit.members[0] ?? null;
}

/** A criatura que ainda tem turno a 0 PV: o corpo dela só morre "if it starts its turn with 0 Hit Points and doesn't regenerate". */
export const actsAtZero = (stats) => (stats?.traits ?? []).some((t) => /starts its turn with 0 Hit Points/i.test(JSON.stringify(t.entries ?? t.text ?? '').replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1')));

/**
 * Os lugares da vez em ordem: o jogador e cada membro de pé de um grupo, um depois do outro, na iniciativa do
 * grupo; o invocado que divide a vez do dono (`rides`) não tem uma; quem caiu só quando é a vez dele, ou quando o texto conta com o turno dele a 0 (a regeneração do Troll).
 * @returns {{ unit: object, member: string|null }[]}
 */
export function turnSlots(state, order, maxOf = (u) => u.max) {
  const out = [];
  for (const u of order.filter((x) => !x.rides || x.id === state?.combat?.turn)) {
    if (u.kind === 'player' || !u.members.length) {
      out.push({ unit: u, member: null });
      continue;
    }
    const acting = state?.combat?.turn === u.id ? turnMemberOf(state, u, maxOf) : null;
    const up = u.members.filter((m) => m === acting || actsAtZero(u.stats) || !memberView(state, m, maxOf(u)).down);
    for (const m of up) out.push({ unit: u, member: m });
  }
  return out;
}

/** Todos os lugares da ordem para mostrar (a lista, a faixa, o arrastar): um por jogador e um por membro, o caído também. */
export function orderPlaces(order) {
  return order.flatMap((u) => (u.kind === 'player' || u.members.length <= 1
    ? [{ unit: u, member: u.kind === 'player' ? null : u.members[0] ?? null }]
    : u.members.map((m) => ({ unit: u, member: m }))));
}

/** O índice do lugar da vez em `slots` (-1 sem combate ou sem a unidade). */
export function turnSlotIndex(state, slots, maxOf = (u) => u.max) {
  const unit = slots.find((x) => x.unit.id === state?.combat?.turn)?.unit;
  if (!unit) return -1;
  const member = turnMemberOf(state, unit, maxOf);
  return slots.findIndex((x) => x.unit.id === unit.id && x.member === member);
}

/** O nome de quem age num lugar ("Giant Boar 2"; o do grupo quando ele está sozinho). */
export const slotName = (slot) => (slot.member && slot.unit.members.length > 1 ? memberLabel(slot.unit, slot.member) : slot.unit.name);

/**
 * Um membro sai do grupo na iniciativa e rola a dele (M10): passa a ter um turno próprio até o fim do combate.
 * @param {{ group: object, member: string, bonus: number, view?: object, rng?: Function, now?: Date }} opts
 */
export function splitEvent({ state = null, group, member, bonus, view = {}, rng, now = new Date() }) {
  const applied = applyEffects(memberRollEffects(view.conditions ?? [], { kind: 'initiative' }, view));
  const r = d20Test({ parts: [{ label: 'Initiative bonus', formula: num(bonus) }, ...applied.parts], ...d20Options({ applied }), ...(rng ? { rng } : {}) });
  const name = memberLabel(group, member);
  return makeEvent('combat', {
    label: `${name} acts alone`,
    rolls: r,
    ops: [
      { op: 'initiative', group: member, value: r.total },
      ...(state?.combat?.turn === group.id && turnMemberOf(state, group) === member ? [{ op: 'combat', turn: member, member }] : []),
    ],
    payload: { lines: [`Initiative ${r.total}, apart from the group`], effects: applied.labels },
  }, now);
}

/** O membro separado volta ao turno do grupo. */
export function rejoinEvent({ state, group, member, now = new Date() }) {
  const ops = [{ op: 'initiative', group: member, value: null }];
  if (state.combat.turn === member) ops.push({ op: 'combat', turn: group.id, member });
  return makeEvent('combat', {
    label: `${memberLabel(group, member)} rejoins the group`,
    ops,
    payload: { lines: [`Acts on ${group.name}'s turn again`] },
  }, now);
}

/** As ações com recarga do bloco: a chave do gasto, o nome e o número que a devolve. */
export function rechargeKeys(stats) {
  const out = [];
  for (const section of ['actions', 'bonus', 'reactions', 'legendary']) {
    (stats?.[section] ?? []).forEach((a, i) => {
      if (a.recharge) out.push({ key: `recharge:${section}:${i}`, name: plainName(a.name), recharge: a.recharge });
    });
  }
  return [...out, ...spellRecharges(stats)];
}

/**
 * Os efeitos das condições de um membro numa rolagem, no formato do diálogo de rolagem do jogador (sem a exaustão).
 * @param {string[]} conditions os nomes das condições do membro.
 * @param {{ kind: 'attack'|'check'|'save'|'initiative', ability?: string }} roll
 */
export function memberRollEffects(conditions, roll, { exhaustion = 0, modifiers = [] } = {}) {
  const ps = memberPlayState({ conditions, exhaustion, modifiers });
  return [...conditionEffects(ps, roll), ...modifierEffects(ps, roll)];
}

/**
 * Um teste de d20 de um membro: ataque, teste, salvaguarda ou iniciativa. Sem o diálogo (`options.applied`), valem as
 * condições, a exaustão e os efeitos do membro com o padrão de cada um.
 * @param {{ label: string, bonus: number, kind: 'attack'|'check'|'save'|'initiative', ability?: string, conditions?: string[],
 *   exhaustion?: number, modifiers?: object[], options?: object, payload?: object, rng?: Function, now?: Date }} opts
 */
export function testEvent({ label, bonus, kind, ability, conditions = [], exhaustion = 0, modifiers = [], options = {}, payload = {}, ops = [], rng, now = new Date() }) {
  const applied = options.applied ?? applyEffects(memberRollEffects(conditions, { kind, ability }, { exhaustion, modifiers }));
  const rolls = d20Test({
    parts: [{ label: PART_LABEL[kind] ?? 'Modifier', formula: num(bonus) }, ...applied.parts, ...bonusParts(options)],
    ...d20Options({ ...options, applied }),
    rng: rngFor(options, rng),
  });
  return makeEvent(kind === 'attack' ? 'attack' : 'check', {
    label,
    rolls,
    ops: [...ops, ...(payload.member ? [...new Set([...modifiers.filter((m) => applied.uses?.includes(m.id)), ...revealed(modifiers, kind)])].map((m) => ({ op: 'effect', member: payload.member, name: m.label, on: false })) : [])],
    payload: { ...payload, mode: rolls.mode, effects: applied.labels, ...(applied.autoFail ? { autoFail: true } : {}), ...(applied.near ? { near: true } : {}), ...(options.cover && options.cover !== 'none' ? { cover: options.cover } : {}) },
  }, now);
}

/**
 * A rolagem de dano de uma ação (todas as partes dela; o crítico dobra os dados), com o que os efeitos somam ao dano.
 * @param {{ label: string, damage: { formula: string, type?: string }[], critical?: boolean, modifiers?: object[], options?: object, payload?: object, rng?: Function, now?: Date }} opts
 */
export function damageRollEvent({ label, damage, critical = false, modifiers = [], options = {}, payload = {}, rng, now = new Date() }) {
  const types = [...new Set(damage.map((d) => d.type).filter(Boolean))];
  const applied = options.applied ?? applyEffects(memberRollEffects([], { kind: 'damage', types }, { modifiers }));
  const parts = [...damage.map((d, i) => ({ label: d.type ? cap(d.type) : 'Damage', formula: (!i && applied.dice) || d.formula })), ...applied.parts, ...bonusParts(options)];
  const rolls = rollParts(parts, { critical, rng: rngFor(options, rng) });
  return makeEvent('damageRoll', { label, rolls, payload: { ...payload, types, critical, ...(applied.labels.length ? { effects: applied.labels } : {}) } }, now);
}

/**
 * Dano em um ou vários membros, cada um pelas defesas dele; o temporário absorve primeiro.
 * @param {{ state: object, targets: { member: string, name: string, max: number, defenses?: object }[], amount: number, type?: string, save?: string|null, affectMax?: boolean, label?: string, now?: Date }} opts
 */
export function hurtEvent({ state, targets, amount, type = '', save = null, onSave = 'half', affectMax = false, fell = 0, mercy = false, label, now = new Date() }) {
  const ops = [];
  const lines = [];
  const checks = [];
  let first = null;
  for (const t of targets) {
    const v = memberView(state, t.member, t.max);
    const trait = traitFor({ defenses: effectiveDefenses({ defenses: t.defenses ?? {} }, memberPlayState(v)) }, type);
    const own = t.save ?? save;
    const taken = own === 'saved' && onSave === 'none' ? 0 : adjustDamage(saveDamage(amount, own), trait);
    const toTemp = Math.min(v.temp, taken);
    const full = Math.min(taken - toTemp, v.current);
    const spared = mercy && full === v.current && v.current > 0;
    const toHp = spared ? v.current - 1 : full;
    ops.push({ op: 'hp', member: t.member, damage: toHp, temp: -toTemp, ...(affectMax ? { max: -(taken - toTemp) } : {}) }, ...(taken > 0 ? brokenOps(state, t.member, v.temp - toTemp) : []));
    const to = Math.max(0, v.current - toHp);
    const extra = [trait && { immune: 'immune', resist: 'resisted', vulnerable: 'vulnerable', 'resist+vulnerable': 'resisted, vulnerable' }[trait], toTemp && `${toTemp} from temporary`].filter(Boolean);
    if (t.saveLine) lines.push(t.saveLine);
    lines.push(`${t.name}: ${taken} damage${extra.length ? ` (${extra.join(', ')})` : ''}, ${v.current} to ${to} HP${to === 0 ? ', down' : spared ? ', knocked out' : ''}${formOver(v, toTemp)}`);
    if (spared) ops.push({ op: 'condition', member: t.member, name: 'Unconscious', on: true });
    if (fell && taken > 0 && !v.conditions.includes('Prone')) {
      ops.push({ op: 'condition', member: t.member, name: 'Prone', on: true });
      lines.push(`${t.name}: Prone`);
    }
    if (v.concentration && taken > 0) {
      if (to === 0 || spared) {
        ops.push(...endMemberConcentrationOps(state, t.member));
        lines.push(`${t.name}: concentration on ${v.concentration.name} ends`);
      } else {
        checks.push({ member: t.member, name: t.name, spell: v.concentration.name, dc: concentrationDc(taken) });
      }
    }
    first ??= { taken, trait };
  }
  const single = targets.length === 1;
  return makeEvent('damage', {
    label: label ?? (single ? (fell ? `${targets[0].name} falls ${fell} ft` : `${targets[0].name} takes damage`) : `Damage to ${targets.length} creatures`),
    ops,
    payload: {
      taken: single ? first?.taken ?? 0 : num(amount),
      type: type || undefined,
      ...(single && first?.trait ? { trait: first.trait } : {}),
      ...(fell ? { fell } : {}),
      ...(save ? { notes: [save === 'saved' ? (onSave === 'none' ? 'Saved: no damage' : 'Saved: half damage') : 'Failed the save'] } : {}),
      lines,
      targets: targets.map((t) => t.member),
      ...(checks.length ? { concentration: checks } : {}),
    },
  }, now);
}

/** O bônus de salvaguarda de um atributo pelo bloco (a salvaguarda proficiente, senão o modificador). */
export function saveBonusOf(stats, ability) {
  const raw = stats?.saves?.[ability];
  return raw != null ? Number(String(raw).replace(/[^-0-9]/g, '')) || 0 : stats?.mods?.[ability] ?? 0;
}

/**
 * A salvaguarda de um membro contra uma CD, com as condições, a exaustão e os efeitos dele (Paralyzed falha a de
 * DES sozinho). Devolve as rolagens, se passou e a linha do card.
 * @param {{ name: string, ability: string, dc: number, bonus: number, view?: object, rng?: Function }} opts
 */
export function memberSave({ name, ability, dc, bonus, view = {}, rng }) {
  const applied = applyEffects(memberRollEffects(view.conditions ?? [], { kind: 'save', ability }, view));
  const rolls = d20Test({ parts: [{ label: 'Save bonus', formula: num(bonus) }, ...applied.parts], ...d20Options({ applied }), rng: rngFor({}, rng) });
  const saved = !applied.autoFail && rolls.total >= num(dc);
  const how = applied.autoFail ? 'fails automatically' : `${rolls.total} vs DC ${num(dc)}, ${saved ? 'saved' : 'failed'}`;
  return { rolls, saved, line: `${name}: ${abilityName(ability)} save ${how}${applied.labels.length ? ` (${applied.labels.map((l) => l.replace(/: automatic failure$/i, '')).join(', ')})` : ''}` };
}

/**
 * Um grupo (ou um jogador) entra num combate já começado: iniciativa rolada, dita ou a de outra unidade (`sameAs`);
 * com `replaces`, a outra sai e a vez passa a ele (a troca de fase de um monstro).
 * @param {{ state: object, group: object, bonus?: number, view?: object, value?: number|string|null, sameAs?: object|null, replaces?: boolean, rng?: Function, now?: Date }} opts
 */
export function joinCombatEvent({ state, group, bonus = 0, view = {}, value = null, sameAs = null, replaces = false, rng, now = new Date() }) {
  const ops = [];
  const lines = [];
  let rolls = null;
  let effects = [];
  let total;
  if (sameAs) {
    total = num(state.initiative?.[sameAs.id]);
    lines.push(`Initiative ${total}, the same as ${sameAs.name}`);
  } else if (value != null && String(value).trim() !== '' && Number.isFinite(Number(value))) {
    total = num(value);
    lines.push(`Initiative ${total}`);
  } else {
    const applied = group.kind === 'player' ? { parts: [], labels: [] } : applyEffects(memberRollEffects(view.conditions ?? [], { kind: 'initiative' }, view));
    rolls = d20Test({ parts: [{ label: 'Initiative bonus', formula: num(bonus) }, ...applied.parts], ...d20Options({ applied }), ...(rng ? { rng } : {}) });
    total = rolls.total;
    effects = applied.labels;
    lines.push(`Initiative ${total}`);
  }
  ops.push({ op: 'initiative', group: group.id, value: total });
  if (sameAs && replaces) {
    ops.push({ op: 'initiative', group: sameAs.id, value: null });
    if (state.combat?.turn === sameAs.id) ops.push({ op: 'combat', turn: group.id, member: group.kind === 'player' ? null : group.members?.[0] ?? null });
    lines.push(`${sameAs.name} leaves the combat`);
  }
  return makeEvent('combat', { label: `${group.name} joins the combat`, rolls, ops, payload: { lines, ...(effects.length ? { effects } : {}) } }, now);
}

/**
 * Uma unidade da ordem de iniciativa sai do combate (fugiu, se rendeu, a fase acabou). Se era a vez dela, a vez passa à
 * seguinte, sem os começos de turno (recarga, lendárias): o mestre segue com "Next turn" quando quiser.
 * @param {{ state: object, unit: object, groups: object[], bonus?: object, now?: Date }} opts
 */
export function leaveCombatEvent({ state, unit, groups, bonus = {}, now = new Date() }) {
  const ops = [{ op: 'initiative', group: unit.id, value: null }];
  if (state.combat?.turn === unit.id) {
    const order = initiativeOrder(state, groups, bonus);
    const at = order.findIndex((u) => u.id === unit.id);
    const rest = order.filter((u) => u.id !== unit.id);
    const next = order.slice(at + 1).find((u) => u.id !== unit.id) ?? rest[0] ?? null;
    const wrapped = next && order.indexOf(next) < at;
    ops.push({ op: 'combat', turn: next?.id ?? null, member: turnMemberOf({ ...state, combat: { ...state.combat, member: null } }, next), ...(wrapped ? { round: state.combat.round + 1 } : {}) });
  }
  return makeEvent('combat', { label: `${unit.name} leaves the combat`, ops, payload: { lines: ['Out of the initiative order'] } }, now);
}

/** O que um membro guarda que outra cena pode levar: dano, temporário, máximo, condições e exaustão. */
export function carriedState(m) {
  const x = m ?? emptyMember();
  return { damage: num(x.damage), temp: num(x.temp), maxDelta: num(x.maxDelta), conditions: [...(x.conditions ?? [])], exhaustion: num(x.exhaustion) };
}

/** Um membro sem nada de diferente do descansado (o que a cena ainda não tocou). */
export function isFresh(m) {
  const c = carriedState(m);
  return !c.damage && !c.temp && !c.maxDelta && !c.conditions.length && !c.exhaustion;
}

/**
 * O estado de um NPC trazido de outra cena: o membro desta cena, ainda descansado, recebe o dano, o
 * temporário, o ajuste do máximo, as condições e a exaustão que ele tinha lá.
 * @param {{ state: object, member: string, name: string, max: number, from: { scene: string, state: object }, now?: Date }} opts
 */
export function carryOverEvent({ state, member, name, max, from, now = new Date() }) {
  const here = carriedState(memberOf(state, member));
  const there = carriedState(from.state);
  const ops = [{ op: 'hp', member, damage: there.damage - here.damage, temp: there.temp - here.temp, max: there.maxDelta - here.maxDelta }];
  for (const c of there.conditions) if (!here.conditions.includes(c)) ops.push({ op: 'condition', member, name: c, on: true });
  if (there.exhaustion !== here.exhaustion) ops.push({ op: 'exhaustion', member, level: there.exhaustion });
  const total = Math.max(0, num(max) + there.maxDelta);
  const hp = Math.max(0, total - there.damage);
  return makeEvent('note', {
    label: `${name}: as in ${from.scene}`,
    ops,
    payload: { lines: [`${hp}/${total} HP${hp === 0 ? ', down' : ''}${there.temp ? `, ${there.temp} temporary` : ''}`, ...(there.conditions.length ? [there.conditions.join(', ')] : [])], carried: true },
  }, now);
}

/**
 * Os ataques de uma forma do Multiattack (multiattackPlan), um evento de ataque por rolagem, com as mesmas opções do
 * diálogo; os dados da mesa seguem em ordem pelos ataques e o resto o app rola.
 * @param {{ member: string, name: string, stats: object, option: object, conditions?: string[], exhaustion?: number, modifiers?: object[], options?: object, rng?: Function, now?: Date }} opts
 */
export function multiattackEvents({ member, name, stats, option, conditions = [], exhaustion = 0, modifiers = [], effects = null, options = {}, rng, now = new Date() }) {
  const later = effects ? applyEffects(effects.filter((e) => !firstOnly(e)), options.effectIds ?? null) : null;
  const seq = rngFor(options, rng);
  const rest = { ...options, manual: [] };
  return attackSteps(option).map((step, i) => testEvent({
    label: `${name}: ${step.name}${step.of > 1 ? ` (${step.n} of ${step.of})` : ''}`,
    bonus: stats.actions[step.index].attack?.bonus ?? 0,
    kind: 'attack',
    conditions,
    exhaustion,
    modifiers: i ? [] : modifiers,
    options: i && later ? { ...rest, applied: later } : rest,
    rng: seq,
    now,
    payload: {
      attackKey: `${member}|actions:${step.index}`,
      name: step.name,
      multiattack: { n: step.n, of: step.of },
      ...(i === 0 && option.uses?.length ? { lines: [`Multiattack: also ${option.uses.join(' and ')}`] } : {}),
    },
  }));
}

/**
 * Cura, temporário ou máximo num membro (o que o HealPanel devolve).
 * @param {{ state: object, member: string, name: string, max: number, kind: 'heal'|'temp'|'max', amount: number, replace?: boolean, now?: Date }} opts
 */
export function healEvent({ state, member, name, max, kind, amount, replace = false, now = new Date() }) {
  const v = memberView(state, member, max);
  const n = Math.max(0, Math.floor(num(amount)));
  if (kind === 'temp') {
    const to = replace ? n : Math.max(v.temp, n);
    return makeEvent('tempHp', {
      label: `${name}: temporary hit points`,
      ops: [{ op: 'hp', member, temp: to - v.temp }],
      payload: { from: v.temp, to, amount: n, ...(to === v.temp && v.temp > n ? { kept: true } : {}) },
    }, now);
  }
  if (kind === 'max') {
    return makeEvent('maxHp', {
      label: `${name}: hit point maximum`,
      ops: [{ op: 'hp', member, max: n }],
      payload: { amount: n, from: v.max, to: v.max + n },
    }, now);
  }
  const healed = Math.min(n, v.max - v.current);
  return makeEvent('heal', {
    label: `${name} heals`,
    ops: [{ op: 'hp', member, damage: -healed }],
    payload: { healed, from: v.current, to: v.current + healed },
  }, now);
}

/**
 * Uma condição ou um efeito posto (`on`) ou tirado num membro. Com o `state`, uma condição que incapacita termina a
 * concentração do membro (e o que dependia dela) no mesmo evento.
 */
export function markEvent({ state = null, member, name, what, mark, on, modifier = null, until = null, now = new Date() }) {
  const condition = what === 'condition';
  const was = state ? memberOf(state, member).concentration : null;
  const ends = condition && on && was && incapacitates(mark) ? endMemberConcentrationOps(state, member) : [];
  const lines = [on ? (condition ? `Condition added${until ? `, ${leaveText(until, member)}` : ''}` : 'Effect added') : (condition ? 'Condition removed' : 'Effect removed')];
  if (ends.length) lines.push(`Concentration on ${was.name} ends`);
  const { exhaustion, spent } = state ? memberOf(state, member) : emptyMember();
  const back = condition && !on && mark === 'Suffocation' && spent.choked ? Math.max(0, exhaustion - spent.choked) : null;
  if (back != null) {
    ends.push({ op: 'exhaustion', member, level: back }, { op: 'restore', member, key: 'choked' });
    lines.push(`Breathing again: Exhaustion ${exhaustion} to ${back}`);
  }
  return makeEvent(condition ? 'condition' : 'modifier', {
    label: on ? `${name}: ${mark}` : `${name}: ${mark} ended`,
    ops: [{ op: condition ? 'condition' : 'effect', member, name: mark, on, ...(modifier && on ? { modifier } : {}), ...(until && on && condition ? { until } : {}) }, ...ends],
    payload: { lines },
  }, now);
}

/** A condição incapacita (ela mesma, ou pelo que inclui: Paralyzed, Stunned, Unconscious, Petrified). */
export function incapacitates(name) {
  const seen = new Set();
  const visit = (id) => {
    if (!CONDITIONS[id] || seen.has(id)) return false;
    seen.add(id);
    return id === 'incapacitated' || (CONDITIONS[id].includes ?? []).some(visit);
  };
  return visit(conditionId(name));
}

/** Termina a concentração de um membro e tira, de todos os membros, os efeitos que dependiam dela. */
export function endMemberConcentrationOps(state, member) {
  if (!memberOf(state, member).concentration) return [];
  const ops = [{ op: 'concentration', member, value: null }, ...zonesEndOps(sceneOf(state).effects, member)];
  for (const [id, m] of Object.entries(state.members ?? {})) {
    for (const mod of m.modifiers ?? []) {
      if (mod.concentrationOf !== member) continue;
      ops.push({ op: 'effect', member: id, name: mod.label, on: false });
      for (const c of mod.conditions ?? []) if ((m.conditions ?? []).includes(c)) ops.push({ op: 'condition', member: id, name: c, on: false });
    }
  }
  return ops;
}

/** Os membros que se concentram em algo com este nome (para ligar um efeito à concentração de quem o lançou). */
export function concentratingOn(state, spell) {
  const key = String(spell ?? '').trim().toLowerCase();
  if (!key) return [];
  return Object.entries(state.members ?? {}).filter(([, m]) => String(m.concentration?.name ?? '').toLowerCase() === key).map(([id]) => id);
}

/**
 * Começa (`spell`) ou termina a concentração de um membro; a nova termina a antiga e o que dependia dela.
 * @param {{ state: object, member: string, name: string, spell?: string|null, now?: Date }} opts
 */
export function concentrationEvent({ state, member, name, spell = null, now = new Date() }) {
  const was = memberOf(state, member).concentration;
  const ends = endMemberConcentrationOps(state, member).filter((o) => o.op !== 'concentration');
  const lines = [was && spell ? `${was.name} ends` : was ? `On ${was.name}` : ''];
  if (ends.length) lines.push(`${ends.length} effect${ends.length === 1 ? '' : 's'} ended with it`);
  return makeEvent('concentration', {
    label: spell ? `${name}: concentrating on ${spell}` : `${name}: concentration ended`,
    ops: [...ends, { op: 'concentration', member, value: spell ? { name: spell } : null }],
    payload: { name: spell, lines: lines.filter(Boolean) },
  }, now);
}

/**
 * O save de CON de um membro para manter a concentração (pelo diálogo de rolagem do jogador); a falha a termina no
 * mesmo evento, com os efeitos que dependiam dela.
 * @param {{ state: object, member: string, name: string, dc: number, bonus: number, view?: object, options?: object, rng?: Function, now?: Date }} opts
 */
export function concentrationSaveEvent({ state, member, name, dc, bonus, view = {}, options = {}, rng, now = new Date() }) {
  const applied = options.applied ?? applyEffects(memberRollEffects(view.conditions ?? [], { kind: 'save', ability: 'con' }, view));
  const rolls = d20Test({
    parts: [{ label: 'Constitution save', formula: num(bonus) }, ...applied.parts, ...bonusParts(options)],
    ...d20Options({ ...options, applied }),
    rng: rngFor(options, rng),
  });
  const kept = !applied.autoFail && rolls.total >= num(dc);
  const spell = memberOf(state, member).concentration?.name ?? null;
  return makeEvent('concentrationCheck', {
    label: spell ? `${name}: concentration on ${spell}` : `${name}: concentration`,
    rolls,
    ops: kept || !spell ? [] : endMemberConcentrationOps(state, member),
    payload: { dc: num(dc), kept, name: spell, member, effects: applied.labels, ...(applied.autoFail ? { autoFail: true } : {}) },
  }, now);
}

/** O nível da exaustão de um membro (0 a tira). */
export function exhaustionEvent({ state, member, name, level, now = new Date() }) {
  const from = memberOf(state, member).exhaustion;
  const to = clamp(Math.floor(num(level)), 0, 6);
  return makeEvent('condition', {
    label: to ? `${name}: Exhaustion ${to}` : `${name}: Exhaustion ended`,
    ops: [{ op: 'exhaustion', member, level: to }],
    payload: { lines: [`Level ${from} to ${to}${to === 6 ? ': the creature dies' : ''}`] },
  }, now);
}

/** O estado de um membro na forma do play mode do jogador (as condições por chave, a exaustão e os modificadores). */
export function memberPlayState(view) {
  const conditions = Object.fromEntries((view?.conditions ?? []).map((n) => [conditionId(n), 1]));
  if (conditions.exhaustion) conditions.exhaustion = Math.max(1, num(view?.exhaustion));
  return { conditions, modifiers: view?.modifiers ?? [] };
}

/** O mínimo de catálogo que as contas do jogador (effectiveAc, effectiveSpeeds, effectiveDefenses) leem de um bloco. */
function creatureCatalog(stats) {
  const speeds = {};
  for (const [k, v] of Object.entries(stats?.speed ?? {})) {
    const feet = typeof v === 'number' ? v : Number(v?.number);
    if (Number.isFinite(feet)) speeds[k] = { feet };
  }
  return { defenses: defensesOf(stats), stats: { ac: stats?.ac?.value ?? null, hasArmor: true, speed: speeds.walk?.feet ?? null, speeds } };
}

/**
 * A CA, os deslocamentos e as defesas de um membro com as condições e os efeitos (as contas do jogador).
 * @returns {{ ac: number|null, speeds: Record<string, { feet: number, base: number }>, defenses: object }}
 */
export function memberEffective(stats, view) {
  const catalog = creatureCatalog(stats);
  const ps = memberPlayState(view);
  return { ac: effectiveAc(catalog, ps), speeds: effectiveSpeeds(catalog, ps), defenses: effectiveDefenses(catalog, ps) };
}

/**
 * Usar uma ação com recarga ou com usos por dia: gasta, e o card diz a CD.
 * @param {{ member: string, name: string, action: object, section: string, index: number, now?: Date }} opts
 */
export function spendEvent({ member, name, action, section, index, reaction = false, now = new Date() }) {
  const ops = reaction ? [reactionOp(member)] : [];
  if (action.recharge) ops.push({ op: 'spend', member, key: `recharge:${section}:${index}` });
  if (action.perDay) ops.push({ op: 'spend', member, key: `day:${section}:${index}` });
  return makeEvent('use', {
    label: `${name}: ${action.name}`,
    ops,
    payload: {
      ...(action.save ? { save: { dc: action.save.dc, abilities: [String(action.save.ability ?? '').toUpperCase()] } } : {}),
      types: action.damage?.map((d) => d.type).filter(Boolean) ?? [],
      lines: [action.recharge ? 'Spent until it recharges' : action.perDay ? `${action.perDay} per day` : 'Used', reaction ? 'Reaction' : ''].filter(Boolean),
      member,
      actionKey: `${section}:${index}`,
    },
  }, now);
}

/**
 * Uma magia lançada por um membro (um grupo de creatureSpells e uma linha dele): gasta o uso e, se a magia pede
 * concentração, começa a concentração nela (a antiga termina com o que dependia dela).
 * @param {{ state: object, member: string, name: string, group: object, row: object, index: number, now?: Date }} opts
 */
export function castSpellEvent({ state, member, name, group, row, index, now = new Date() }) {
  const ops = revealed(memberOf(state, member).modifiers, 'cast').map((m) => ({ op: 'effect', member, name: m.label, on: false }));
  const use = row.use;
  if (use?.legendary) ops.push(...legendaryOps(member, use.legendary, use.once));
  else if (use?.key) ops.push({ op: 'spend', member, key: use.key });
  const lines = [];
  if (group.cost === 'reaction') {
    ops.push(reactionOp(member));
    lines.push('Reaction');
  }
  if (use?.max) lines.push(`${Math.max(0, use.max - num(memberOf(state, member).spent[use.key]) - 1)} of ${use.max} left${use.pool ? ` for ${group.name.replace(/ *[(][^)]*[)]$/, '')}` : ''}`);
  if (use?.recharge) lines.push('Spent until it recharges');
  if (use?.legendary) lines.push(`${use.legendary} legendary action${use.legendary === 1 ? '' : 's'}`);
  if (row.concentration) {
    const was = memberOf(state, member).concentration;
    ops.push(...endMemberConcentrationOps(state, member).filter((o) => o.op !== 'concentration'), { op: 'concentration', member, value: { name: row.name } });
    if (was) lines.push(`Concentration on ${was.name} ends`);
  }
  const action = row.action;
  const way = use?.legendary ? 'Legendary action' : use?.recharge ? `Recharge ${use.recharge === 6 ? '6' : `${use.recharge}-6`}` : use?.max ? `${use.max}/Day${use.pool ? '' : ' each'}` : 'At will';
  return makeEvent('cast', {
    label: `${name} casts ${row.name}${row.version ? ` (level ${row.version})` : ''}`,
    ops,
    payload: {
      way,
      ...(ECONOMY_KINDS.has(group.cost) ? { economy: group.cost } : {}),
      ...(row.concentration ? { concentration: true } : {}),
      ...(action?.save ? { save: { dc: action.save.dc, ability: action.save.ability } } : {}),
      types: action?.damage?.map((d) => d.type).filter(Boolean) ?? [],
      lines,
      member,
      spell: { name: row.name, source: row.source },
      ...(action?.damage?.length && !action.attack ? { attackKey: `${member}|spell-${group.index}:${index}`, spellDamage: true } : {}),
    },
  }, now);
}

/** Rola a recarga (1d6) de uma ação gasta; com o número, ela volta. */
export function rechargeEvent({ member, name, action, key, rng, now = new Date() }) {
  const roll = rollFormula('1d6', rng ? { rng } : {});
  const back = roll.total >= action.recharge;
  return makeEvent('recharge', {
    label: `${name}: ${action.name} recharge`,
    rolls: { total: roll.total, parts: [{ label: `Recharge ${action.recharge === 6 ? '6' : `${action.recharge}-6`}`, formula: '1d6', total: roll.total, groups: roll.groups }] },
    ops: back ? [{ op: 'restore', member, key }] : [],
    payload: { lines: [back ? 'Ready again' : 'Still spent'], member, recharges: [{ member, key, total: roll.total, back, need: action.recharge }] },
  }, now);
}

/** O gasto de uma ação lendária; `once`, a chave da que não se repete até a próxima vez. */
export const legendaryOps = (member, cost = 1, once = null) => [
  { op: 'spend', member, key: 'legendary', ...(cost > 1 ? { amount: cost } : {}) },
  ...(once ? [{ op: 'spend', member, key: once }] : []),
];

/** Gastar uma ação lendária (`spend`) ou devolver todas (`refill`). */
export function legendaryEvent({ member, name, mode, action = null, cost = 1, once = null, now = new Date() }) {
  return makeEvent('legendary', {
    label: mode === 'spend' ? `${name}: ${action ?? 'legendary action'}` : `${name}: legendary actions back`,
    ops: mode === 'spend' ? legendaryOps(member, cost, once) : [{ op: 'restore', member, key: 'legendary' }],
    payload: { lines: [mode === 'spend' ? (cost > 1 ? `${cost} spent` : 'One spent') : 'All back'] },
  }, now);
}

/**
 * Começa o combate: cada monstro e NPC rola a iniciativa do grupo (uma por grupo, a regra do DMG,
 * com as condições do primeiro membro); cada jogador traz o número que disse ou um d20 puro.
 * @param {{ state: object, groups: object[], bonus: Record<string, number>, conditions?: Record<string, string[]>, players?: Record<string, number|null>, rng?: Function, now?: Date }} opts
 */
export function startCombatEvent({ state, groups, bonus = {}, conditions = {}, marks = {}, players = {}, waiting = [], surprised = [], rng, now = new Date() }) {
  const ops = [];
  const parts = [];
  const lines = [];
  const after = { ...state, initiative: {} };
  const held = new Set(waiting);
  const caught = new Set(surprised);
  const rolled = [];
  for (const g of groups) {
    if (held.has(g.id) || (g.ally && g.ally.order !== 'own')) continue;
    let value;
    if (g.kind === 'player') {
      const said = players[g.id];
      if (said != null && Number.isFinite(Number(said))) {
        value = num(said);
        lines.push(`${g.name}: ${value}`);
      } else {
        const r = d20Test({ disadvantage: caught.has(g.id) ? 1 : 0, ...(rng ? { rng } : {}) });
        value = r.total;
        parts.push({ ...r.parts[0], label: g.name, total: r.total });
      }
    } else {
      const view = marks[g.id] ?? { conditions: conditions[g.id] ?? [] };
      const applied = applyEffects([...memberRollEffects(view.conditions ?? [], { kind: 'initiative' }, view), ...(caught.has(g.id) ? [SURPRISED] : [])]);
      const r = d20Test({ parts: [{ label: 'Initiative', formula: num(bonus[g.id]) }, ...applied.parts], ...d20Options({ applied }), ...(rng ? { rng } : {}) });
      value = r.total;
      parts.push({ label: g.name, formula: `1d20${signed(num(bonus[g.id]))}`, total: r.total, groups: r.parts.flatMap((p) => p.groups) });
    }
    if (parts.length > rolled.length) rolled.push(g.id);
    ops.push({ op: 'initiative', group: g.id, value });
    after.initiative[g.id] = value;
  }
  const order = initiativeOrder(after, groups, bonus);
  const first = order[0] ? { unit: order[0], member: turnMemberOf({ ...after, combat: { member: null } }, order[0]) } : null;
  ops.push({ op: 'combat', on: true, round: 1, turn: order[0]?.id ?? null, member: first?.member ?? null });
  return makeEvent('combat', {
    label: 'Combat starts',
    rolls: parts.length ? { parts } : null,
    ops,
    payload: { round: 1, started: true, rolled, lines: [...lines, caught.size ? `Surprised: ${groups.filter((g) => caught.has(g.id)).map((g) => g.name).join(', ')}` : '', first ? `First: ${slotName(first)}` : '', held.size ? `Not in the fight yet: ${groups.filter((g) => held.has(g.id)).map((g) => g.name).join(', ')}` : ''].filter(Boolean) },
  }, now);
}

/**
 * O próximo turno: a vez passa ao próximo grupo (depois do último, a rodada sobe). No começo do turno
 * de um monstro ou NPC, cada membro vivo rola a recarga do que gastou e recupera as ações lendárias.
 * @param {{ state: object, groups: object[], bonus?: Record<string, number>, statsOf: (group: object) => object|null, maxOf: (group: object) => number, rng?: Function, now?: Date }} opts
 */
export function nextTurnEvent({ state, groups, bonus = {}, statsOf, maxOf, rng, now = new Date() }) {
  const order = initiativeOrder(state, groups, bonus);
  if (!order.length) return null;
  const slots = turnSlots(state, order, maxOf);
  if (!slots.length) return null;
  const at = turnSlotIndex(state, slots, maxOf);
  const wrap = at === -1 || at === slots.length - 1;
  const slot = wrap ? slots[0] : slots[at + 1];
  const next = slot.unit;
  const round = wrap && at !== -1 ? state.combat.round + 1 : Math.max(1, state.combat.round);
  const ops = [{ op: 'combat', round, turn: next.id, member: slot.member }];
  const parts = [];
  const lines = [];
  const recharged = [];
  const stats = next.kind === 'player' ? null : statsOf(next);
  const acting = slot.member ? [slot.member] : [];
  for (const member of acting) {
    const spent = memberOf(state, member).spent;
    for (const k of ['move', 'dash', ...Object.keys(spent).filter((x) => x.startsWith('once:'))]) if (spent[k]) ops.push({ op: 'restore', member, key: k });
  }
  if (stats) {
    const recharges = rechargeKeys(stats);
    acting.forEach((member) => {
      const v = memberView(state, member, maxOf(next));
      if (v.down) return;
      const who = slotName({ unit: next, member });
      for (const r of recharges) {
        if (!v.spent[r.key]) continue;
        const roll = rollFormula('1d6', rng ? { rng } : {});
        const back = roll.total >= r.recharge;
        parts.push({ label: `${who}: ${r.name}`, formula: '1d6', total: roll.total, groups: roll.groups });
        lines.push(`${who}: ${r.name} ${back ? 'recharged' : 'still spent'} (${roll.total})`);
        recharged.push({ member, key: r.key, total: roll.total, back, need: r.recharge });
        if (back) ops.push({ op: 'restore', member, key: r.key });
      }
      if (v.spent.reaction) ops.push({ op: 'restore', member, key: 'reaction' });
      if (stats.legendaryActions && v.spent.legendary) {
        ops.push({ op: 'restore', member, key: 'legendary' });
        lines.push(`${who}: legendary actions back`);
      }
    });
  }
  const over = overOps(state, groups, { keys: placeKeys(order), turn: slot.member ?? next.id, round });
  ops.push(...over.ops);
  lines.push(...over.lines);
  if (round > state.combat.round) {
    for (const e of sceneOf(state).effects) {
      if (e.rounds && e.startRound != null && round >= e.startRound + e.rounds) {
        ops.push({ op: 'sceneEffect', name: e.label, on: false });
        lines.push(`Scene: ${e.label} ended`);
      }
    }
  }
  return makeEvent('combat', {
    label: `${slotName(slot)}'s turn`,
    rolls: parts.length ? { parts } : null,
    ops,
    payload: { round, turn: next.id, member: slot.member, ...(recharged.length ? { recharges: recharged } : {}), lines: [wrap && at !== -1 ? `Round ${round}` : '', ...lines].filter(Boolean) },
  }, now);
}

/** As chaves dos lugares da ordem, como a mesa as manda às fichas. */
export const placeKeys = (order) => orderPlaces(order).map(({ unit, member }) => member ?? unit.id);

/** O relógio dos prazos (engine/until) agora, ou null fora de um combate. */
export function clockOf(state, order, maxOf = (u) => u.max) {
  const unit = state?.combat.on ? order.find((u) => u.id === state.combat.turn) : null;
  return unit ? { keys: placeKeys(order), turn: turnMemberOf(state, unit, maxOf) ?? unit.id, round: state.combat.round } : null;
}

/** Tira um efeito de um membro, com as condições que só ele trazia. */
export function endEffectOps(state, member, label) {
  const m = memberOf(state, member);
  const mod = (m.modifiers ?? []).find((x) => x.label === label);
  const others = (m.modifiers ?? []).filter((x) => x.label !== label).flatMap((x) => x.conditions ?? []);
  return [
    { op: 'effect', member, name: label, on: false },
    ...(mod?.conditions ?? []).filter((c) => m.conditions.includes(c) && !others.includes(c)).map((c) => ({ op: 'condition', member, name: c, on: false })),
  ];
}

/** O texto da forma que o dano acabou, ou vazio. */
const formOver = (v, toTemp) => (toTemp && toTemp === v.temp ? v.modifiers.filter((m) => m.form).map((m) => `; ${m.label} ends`).join('') : '');

/** O que um dano desfaz no membro (o sono, o medo do Turn Undead, a forma sem os PV temporários dela). */
const brokenOps = (state, member, temp = 1) => (memberOf(state, member).modifiers ?? []).filter((m) => m.endsOnDamage || (m.form && temp <= 0)).flatMap((m) => endEffectOps(state, member, m.label));

/** O que acabou pelo relógio (sem ele, tudo o que tem prazo): { ops, lines }. */
function overOps(state, groups, clock = null) {
  const done = (until) => until && (!clock || isOver(until, clock));
  const ops = [];
  const lines = [];
  for (const [member, m] of Object.entries(state.members ?? {})) {
    const ended = [];
    for (const [name, until] of Object.entries(m.until ?? {})) {
      if (!done(until)) continue;
      ops.push({ op: 'condition', member, name, on: false });
      ended.push(name);
    }
    for (const mod of m.modifiers ?? []) {
      if (!done(mod.until) && !(clock && mod.rounds && mod.startRound != null && clock.round >= mod.startRound + mod.rounds)) continue;
      ops.push(...endEffectOps(state, member, mod.label));
      ended.push(mod.label);
    }
    if (ended.length) lines.push(`${memberName(groups, member)}: ${ended.join(', ')} ended`);
  }
  return { ops, lines };
}

/**
 * Volta uma vez na ordem (o Next turn tocado antes da hora): só a vez e a rodada; null quando não há para onde voltar.
 * @param {{ state: object, groups: object[], bonus?: object, now?: Date }} opts
 */
export function previousTurnEvent({ state, groups, bonus = {}, maxOf = (u) => u.max, now = new Date() }) {
  const slots = turnSlots(state, initiativeOrder(state, groups, bonus), maxOf);
  const at = turnSlotIndex(state, slots, maxOf);
  if (!slots.length || at === -1 || (at === 0 && state.combat.round <= 1)) return null;
  const prev = at === 0 ? slots[slots.length - 1] : slots[at - 1];
  const round = at === 0 ? state.combat.round - 1 : state.combat.round;
  return makeEvent('combat', {
    label: `Back to ${slotName(prev)}'s turn`,
    ops: [{ op: 'combat', round, turn: prev.unit.id, member: prev.member }],
    payload: { round, turn: prev.unit.id, member: prev.member, back: true, lines: at === 0 ? [`Round ${round}`] : [] },
  }, now);
}

/** Os pés que sobram ao membro nesta vez: o deslocamento, mais um por Dash, menos o que andou. */
export function memberMoveLeft(view, speed) {
  return num(speed) * (1 + num(view?.spent?.dash)) - num(view?.spent?.move);
}

/**
 * Um monstro ou NPC anda (ou corre, com `dash`) na vez dele: o card `move` com os pés que sobram.
 * @param {{ state: object, member: string, name: string, feet: number, speed: number, text?: string|null, dash?: boolean, now?: Date }} opts
 */
export function creatureMoveEvent({ state, member, name, feet, speed, text = null, dash = false, now = new Date() }) {
  const moved = Math.max(0, Math.trunc(num(feet)));
  const v = memberOf(state, member);
  const ops = [
    ...(moved ? [{ op: 'spend', member, key: 'move', amount: moved }] : []),
    ...(dash ? [{ op: 'spend', member, key: 'dash' }] : []),
  ];
  const left = num(speed) * (1 + num(v.spent.dash) + (dash ? 1 : 0)) - num(v.spent.move) - moved;
  return makeEvent('move', {
    label: dash ? `${name}: Dash${moved ? `, ${text ? text.toLowerCase() : `${moved} ft`}` : ''}` : `${name}: ${text ? text.toLowerCase() : `moved ${moved} ft`}`,
    ops,
    payload: { member, moved, left, ...(dash ? { dash: true, economy: 'action' } : {}) },
  }, now);
}

/** Um monstro ou NPC levanta: o Prone acaba e os pés saem da vez dele. `mark` é o nome da condição como está no membro. */
export function creatureStandEvent({ state, member, name, mark = 'Prone', feet, speed, now = new Date() }) {
  const e = creatureMoveEvent({ state, member, name, feet, speed, now });
  return { ...e, label: `${name}: stood up`, ops: [{ op: 'condition', member, name: mark, on: false }, ...e.ops] };
}

/**
 * O resumo do fim do combate (K6): as rodadas, quem caiu neste combate (quem já estava caído no começo não conta), o XP
 * dos que caíram dividido pelos jogadores da cena e os PV de cada NPC que lutou (o que o "Carry over" leva adiante).
 * @param {{ doc: object, state: object, groups: object[] }} opts os grupos do elenco (com `xp` e `max`, useSceneCast)
 * @returns {{ rounds: number, fallen: { member: string, name: string, xp: number }[], xp: number, players: number, each: number|null, npcs: { member: string, name: string, current: number, max: number, down: boolean, conditions: string[] }[] }}
 */
export function combatSummary({ doc, state, groups }) {
  const events = (doc?.events ?? []).slice(0, doc?.cursor ?? 0);
  const start = events.map((e) => !!e.payload?.started).lastIndexOf(true);
  const before = start === -1 ? null : events.slice(0, start).reduce(applySceneEvent, doc.baseline);
  const fought = new Set(Object.keys(state.initiative ?? {}));
  for (const e of start === -1 ? [] : events.slice(start)) for (const op of e.ops ?? []) if (op.op === 'initiative') fought.add(op.group);
  const fallen = [];
  const npcs = [];
  for (const g of groups) {
    if (g.kind === 'player') continue;
    const inFight = fought.has(g.id) || g.members.some((m) => fought.has(m));
    if (!inFight) continue;
    for (const m of g.members) {
      const v = memberView(state, m, g.max);
      const name = memberLabel(g, m);
      if (v.down && !(before && memberView(before, m, g.max).down)) fallen.push({ member: m, name, xp: isFoe(state, g) ? num(g.xp) : 0 });
      if (g.kind === 'npc') npcs.push({ member: m, name, current: v.current, max: v.max, down: v.down, conditions: [...v.conditions] });
    }
  }
  const players = groups.filter((g) => g.kind === 'player').length;
  const xp = fallen.reduce((n, f) => n + f.xp, 0);
  return { rounds: num(state.combat?.round), fallen, xp, players, each: players ? Math.floor(xp / players) : null, npcs };
}

/** As linhas do resumo, para o card do histórico. */
export function summaryLines(summary) {
  const s = summary;
  const lines = [`After ${s.rounds} round${s.rounds === 1 ? '' : 's'}`];
  if (s.fallen.length) lines.push(`Fell: ${s.fallen.map((f) => f.name).join(', ')}`);
  if (s.xp) lines.push(`XP: ${s.xp.toLocaleString('en-US')}${s.each != null ? ` (${s.each.toLocaleString('en-US')} each for ${s.players} player${s.players === 1 ? '' : 's'})` : ''}`);
  for (const n of s.npcs) lines.push(`${n.name}: ${n.down ? 'down' : `${n.current}/${n.max} HP`}${n.conditions.length ? `, ${n.conditions.join(', ')}` : ''}`);
  return lines;
}

/** Fim do combate: a iniciativa de todos é esquecida; com `summary` (combatSummary), o card leva o resumo. */
export function endCombatEvent({ state, groups = [], summary = null, now = new Date() }) {
  const over = overOps(state, groups);
  over.ops.push(...sceneOf(state).effects.filter((e) => e.zone).map((e) => ({ op: 'sceneEffect', name: e.label, on: false })));
  const round = Math.max(1, num(state.combat.round));
  const clock = clockEndOps(state, round * ROUND_SECONDS, round);
  return makeEvent('combat', {
    label: 'Combat ends',
    ops: [{ op: 'combat', on: false, round: 0, turn: null }, ...clock.ops, ...over.ops],
    payload: summary
      ? { summary, lines: [...summaryLines(summary), ...clock.lines, ...over.lines] }
      : { lines: [`After ${state.combat.round} round${state.combat.round === 1 ? '' : 's'}`, ...clock.lines, ...over.lines] },
  }, now);
}

/** Se o combate começou e ninguém agiu ainda: desde o começo, só iniciativas. */
export function untouchedFight(doc) {
  const events = doc.events.slice(0, doc.cursor);
  const start = events.findLastIndex((e) => e.kind === 'combat' && e.payload?.started);
  return start !== -1 && events.slice(start + 1).every((e) => e.kind === 'combat' && (e.ops ?? []).some((o) => o.op === 'initiative'));
}

/** A iniciativa de um jogador mudada durante o combate; com `reseat`, a vez vai para quem ficou em primeiro. */
export function playerInitiativeEvent({ group, name, value, by = 'Set by hand', reseat = null, now = new Date() }) {
  const ops = [{ op: 'initiative', group, value: num(value) }];
  const lines = [by];
  if (reseat) {
    const { state, groups, bonus, maxOf } = reseat;
    const next = { ...state, initiative: { ...state.initiative, [group]: num(value) }, combat: { ...state.combat, turn: null, member: null } };
    const [slot] = turnSlots(next, initiativeOrder(next, groups, bonus), maxOf);
    if (slot && slot.unit.id !== state.combat.turn) {
      ops.push({ op: 'combat', turn: slot.unit.id, member: slot.member });
      lines.push(`First: ${slotName(slot)}`);
    }
  }
  return makeEvent('combat', { label: `${name}: initiative ${value}`, ops, payload: { lines } }, now);
}

/**
 * O que um jogador fez, anotado pelo mestre: o que, um texto, os alvos e o dano. Com `apply`, o
 * dano tira os PV dos monstros e NPCs alvo (os jogadores alvo só entram no texto).
 * @param {{ state: object, player: string, what: string, text?: string, targets?: object[], amount?: number, type?: string, apply?: boolean, effect?: object|null, now?: Date }} opts
 */
export function playerNoteEvent({ state, player, what, text = '', targets = [], amount = 0, type = '', apply = false, effect = null, save = null, rng, now = new Date() }) {
  const n = Math.max(0, Math.floor(num(amount)));
  const creatures = targets.filter((t) => t.member).map((t) => {
    if (!save) return t;
    const r = memberSave({ name: t.name, ability: save.ability, dc: save.dc, bonus: t.saveBonus ?? 0, view: memberView(state, t.member, t.max), rng });
    return { ...t, save: r.saved ? 'saved' : 'failed', saveLine: r.line, saveTotal: r.rolls.total };
  });
  const hits = apply && n > 0 ? hurtEvent({ state, targets: creatures, amount: n, type, onSave: save?.onSave ?? 'half' }) : null;
  const marks = effect && creatures.length ? creatures.map((t) => ({ op: 'effect', member: t.member, name: effect.label, on: true, modifier: effect })) : [];
  const names = targets.map((t) => t.name);
  const lines = [
    text,
    names.length ? `Target${names.length === 1 ? '' : 's'}: ${names.join(', ')}` : '',
    n > 0 ? `${n}${type ? ` ${type}` : ''} damage${save ? `, DC ${num(save.dc)} ${abilityName(save.ability)} save for ${save.onSave === 'none' ? 'none' : 'half'}` : ''}` : '',
    ...(hits?.payload.lines ?? (save ? creatures.map((t) => t.saveLine) : [])),
    marks.length ? `${effect.label} on ${creatures.map((t) => t.name).join(', ')}` : '',
  ].filter(Boolean);
  return makeEvent('note', {
    label: `${player}: ${what}`,
    ops: [...(hits?.ops ?? []), ...marks],
    payload: { lines, logged: true, player, ...(playerKeys(targets).length ? { players: playerKeys(targets) } : {}), ...(hits?.payload.concentration ? { concentration: hits.payload.concentration } : {}) },
  }, now);
}

/** A cobertura que soma na CA e na salvaguarda de DES. */
const coverOf = (t) => num(t?.cover);

/**
 * As salvaguardas dos alvos de um jogador, roladas antes de aplicar.
 * @param {{ state: object, targets: object[], ability: string, dc: number, rng?: Function }} opts
 * @returns {Record<string, { saved: boolean, line: string, total: number }>}
 */
export function playerSaves({ state, targets, ability, dc, rng }) {
  const out = {};
  for (const t of targets.filter((x) => x.member)) {
    const bonus = num(t.saveBonus) + (ability === 'dex' ? coverOf(t) : 0);
    const r = memberSave({ name: t.name, ability, dc, bonus, view: memberView(state, t.member, t.max), rng });
    out[t.member] = { saved: r.saved, line: r.line, total: r.rolls.total };
  }
  return out;
}

/** O que o card do jogador diz depois do nome, pelo gasto do turno; a ação comum não diz nada. */
const ECONOMY_TAG = { bonus: ' (bonus action)', free: ' (free action)', reaction: ' (reaction)' };

/**
 * O turno de um jogador, aplicado alvo por alvo.
 * @param {{ state: object, player: string, playerId?: string, what?: string, text?: string, mode: string,
 *   targets: { member?: string, name: string, max?: number, defenses?: object, ac?: number, cover?: number }[],
 *   damage?: { amount: number|string, type?: string }[], save?: { ability: string, dc: number, onSave: 'half'|'none' }|null,
 *   outcomes?: Record<string, { hit?: 'hit'|'miss'|'crit', saved?: boolean, line?: string, lrKey?: string }>,
 *   effects?: { kind: 'condition'|'effect', name: string, modifier?: object }[], concentration?: { name: string }|null,
 *   economy?: 'action'|'bonus'|'free'|'reaction'|null, clock?: object|null, now?: Date }} opts
 */
export function playerResultEvent({ state, player, playerId = null, what = '', text = '', mode, targets = [], damage = [], save = null, outcomes = {}, effects = [], concentration = null, reaction = false, economy = null, clock = null, mercy = false, now = new Date() }) {
  const source = playerId ? { key: playerId, name: player } : null;
  const spent = economy ?? (reaction ? 'reaction' : null);
  const ops = [];
  const lines = [];
  if (concentration && playerId) {
    const was = memberOf(state, playerId).concentration;
    ops.push(...endMemberConcentrationOps(state, playerId), { op: 'concentration', member: playerId, value: { name: concentration.name } });
    lines.push(`${player} concentrates on ${concentration.name}${was ? ` (${was.name} ends)` : ''}`);
  }
  const checks = [];
  const parts = damage.map((d) => ({ amount: Math.max(0, Math.floor(num(d.amount))), type: d.type ?? '' })).filter((d) => d.amount > 0);
  const others = targets.filter((x) => !x.member && x.linked !== false).map((x) => x.name);
  const heals = mode === 'heal' ? parts.reduce((n, d) => n + d.amount, 0) : 0;
  if (text) lines.push(text);
  if (mode === 'save' && save) lines.push(`DC ${num(save.dc)} ${String(save.ability).split('/').map(abilityName).join(' or ')} save${parts.length ? `, ${save.onSave === 'none' ? 'no damage' : 'half damage'} on a success` : ''}`);
  for (const tg of targets.filter((x) => x.member)) {
    const v = memberView(state, tg.member, tg.max);
    const o = outcomes[tg.member] ?? {};
    const saved = mode === 'save' && (!!o.saved || !!o.lrKey);
    const affected = mode === 'attack' ? (o.hit ?? 'hit') !== 'miss' : true;
    const head = [];
    if (mode === 'attack') head.push(o.hit === 'miss' ? 'miss' : o.hit === 'crit' ? 'critical hit' : 'hit');
    if (mode === 'save') head.push(o.lrKey ? `${o.line ? o.line.replace(/^[^:]*: /, '') : 'failed'}, Legendary Resistance: saved` : o.line ? o.line.replace(/^[^:]*: /, '') : saved ? 'saved' : 'failed');
    if (o.lrKey) ops.push({ op: 'spend', member: tg.member, key: o.lrKey });
    const defenses = effectiveDefenses({ defenses: tg.defenses ?? {} }, memberPlayState(v));
    let taken = 0;
    const pieces = [];
    if (heals) {
      const { ops: cure, payload } = healEvent({ state, member: tg.member, name: tg.name, max: tg.max, kind: 'heal', amount: heals, now });
      ops.push(...cure);
      head.push(`heals ${payload.healed}, ${payload.from} to ${payload.to} HP`);
    }
    if (affected && mode !== 'effect' && mode !== 'heal') {
      for (const d of parts) {
        const base = saved ? (save?.onSave === 'none' ? 0 : saveDamage(d.amount, 'saved')) : d.amount;
        const trait = traitFor({ defenses }, d.type);
        const got = adjustDamage(base, trait);
        taken += got;
        const mark = trait ? { immune: 'immune', resist: 'resisted', vulnerable: 'vulnerable', 'resist+vulnerable': 'resisted, vulnerable' }[trait] : '';
        pieces.push(`${got}${d.type ? ` ${d.type}` : ''}${mark ? ` (${mark})` : ''}`);
      }
    }
    if (taken > 0) {
      const toTemp = Math.min(v.temp, taken);
      const full = Math.min(taken - toTemp, v.current);
      const spared = mercy && full === v.current && v.current > 0;
      const toHp = spared ? v.current - 1 : full;
      ops.push({ op: 'hp', member: tg.member, damage: toHp, temp: -toTemp }, ...(spared ? [{ op: 'condition', member: tg.member, name: 'Unconscious', on: true }] : []), ...brokenOps(state, tg.member, v.temp - toTemp));
      const to = Math.max(0, v.current - toHp);
      head.push(`${pieces.join(' + ')}${pieces.length > 1 ? ` = ${taken}` : ''} damage${toTemp ? ` (${toTemp} from temporary)` : ''}, ${v.current} to ${to} HP${to === 0 ? ', down' : spared ? ', knocked out' : ''}${formOver(v, toTemp)}`);
      if (v.concentration) {
        if (to === 0 || spared) {
          ops.push(...endMemberConcentrationOps(state, tg.member));
          head.push(`concentration on ${v.concentration.name} ends`);
        } else {
          checks.push({ member: tg.member, name: tg.name, spell: v.concentration.name, dc: concentrationDc(taken) });
        }
      }
    } else if (affected && parts.length && mode !== 'effect' && mode !== 'heal') {
      head.push(pieces.length ? `${pieces.join(' + ')}: no damage` : 'no damage');
    }
    if (mode === 'attack' && (v.modifiers ?? []).some((m) => m.label === NEXT_HIT)) ops.push(...endEffectOps(state, tg.member, NEXT_HIT));
    const lands = mode === 'attack' ? affected : mode === 'save' ? !saved : true;
    if (lands) {
      let ended = false;
      for (const raw of effects) {
        const e = timedEffect(raw, { target: { key: tg.member, name: tg.name }, source, clock });
        if (e.kind === 'condition') {
          ops.push({ op: 'condition', member: tg.member, name: e.name, on: true, ...(e.until ? { until: e.until } : {}) });
          if (!ended && v.concentration && incapacitates(e.name)) {
            ops.push(...endMemberConcentrationOps(state, tg.member));
            ended = true;
          }
        } else {
          ops.push({ op: 'effect', member: tg.member, name: e.name, on: true, ...(e.modifier ? { modifier: e.modifier } : {}) });
          for (const c of e.modifier?.conditions ?? []) {
            ops.push({ op: 'condition', member: tg.member, name: c, on: true });
            if (!ended && v.concentration && incapacitates(c)) {
              ops.push(...endMemberConcentrationOps(state, tg.member));
              ended = true;
            }
          }
        }
      }
      if (effects.length) head.push(effects.map((e) => (e.modifier?.conditions?.length ? `${e.name} (${e.modifier.conditions.join(', ')})` : e.name)).join(', '));
      if (ended) head.push(`concentration on ${v.concentration.name} ends`);
    }
    lines.push(`${tg.name}: ${head.join('; ') || 'nothing'}`);
  }
  for (const tg of targets.filter((x) => !x.member && x.linked === false)) {
    if (outcomes[tg.key]?.hit === 'miss') {
      lines.push(`${tg.name}: miss`);
      continue;
    }
    const total = parts.map((d) => `${d.amount}${d.type ? ` ${d.type}` : ''}`).join(' + ');
    const marks = effects.map((e) => e.name).join(', ');
    const low = parts.reduce((n, d) => n + saveDamage(d.amount, 'saved'), 0);
    const said = heals ? `heals ${heals}`
      : mode === 'save' ? [parts.length && `${total} damage on a failed save, ${save?.onSave === 'none' ? 'none' : low} on a success`, marks && `${marks} on a failure`].filter(Boolean).join('; ')
        : [parts.length && mode !== 'effect' && `${total} damage`, marks].filter(Boolean).join('; ');
    lines.push(`${tg.name}: ${said ? `${said}. ` : ''}${TELL}`);
    if (mode === 'save' || !tg.key) continue;
    for (const raw of effects) {
      const e = timedEffect(raw, { target: { key: tg.key, name: tg.name }, source, clock });
      ops.push({ op: e.kind === 'condition' ? 'condition' : 'effect', member: tg.key, name: e.name, on: true, ...(e.modifier ? { modifier: e.modifier } : {}), ...(e.until ? { until: e.until } : {}) });
      for (const c of e.modifier?.conditions ?? []) ops.push({ op: 'condition', member: tg.key, name: c, on: true });
    }
  }
  if (others.length) lines.push(`${others.length < targets.length ? 'Also' : 'On'}: ${others.join(', ')}`);
  return makeEvent('note', {
    label: `${player}${ECONOMY_TAG[spent] ?? ''}: ${what || { attack: 'Attack', save: 'Saving throw', damage: 'Damage', heal: 'Healing', effect: 'Effect' }[mode] || 'Turn'}`,
    ops,
    payload: {
      lines,
      logged: true,
      player,
      ...(playerId ? { playerId } : {}),
      ...(spent === 'reaction' ? { reaction: true } : {}),
      ...(spent ? { economy: spent } : {}),
      mode,
      ...(save ? { save: { ability: save.ability, dc: num(save.dc), onSave: save.onSave } } : {}),
      targets: targets.filter((x) => x.member).map((x) => x.member),
      ...(playerKeys(targets).length ? { players: playerKeys(targets) } : {}),
      ...(checks.length ? { concentration: checks } : {}),
    },
  }, now);
}

/** O que aconteceu a um, numa linha do cartão de vários. */
function oneLine({ kind, label, payload: p }) {
  if (kind === 'damage') return p.lines;
  if (kind === 'heal') return [`${label.replace(/ heals$/, '')}: ${p.healed} healed, ${p.from} to ${p.to} HP`];
  if (kind === 'tempHp') return [`${label.replace(/: .*$/, '')}: ${p.to} temporary hit points${p.kept ? ' (kept the higher)' : ''}`];
  if (kind === 'maxHp') return [`${label.replace(/: .*$/, '')}: maximum ${p.from} to ${p.to}`];
  const rest = (p.lines ?? []).filter((l) => !['Condition added', 'Effect added'].includes(l)).map((l) => l.replace(/^Condition added, /, ''));
  return [rest.length ? `${label} (${rest.join('; ')})` : label];
}

/** A mesma coisa feita à mão a vários, num cartão com um Undo só; um sozinho fica como é. */
export function togetherEvent(events, label) {
  const [first] = events;
  if (events.length < 2) return first ?? null;
  const all = (k) => events.flatMap((e) => e.payload[k] ?? []);
  const { taken, type } = events.find((e) => e.kind === 'damage')?.payload ?? {};
  const targets = events.flatMap((e) => e.payload.targets ?? e.ops.map((o) => o.member)).filter(Boolean);
  const [players, sent, concentration] = [events.flatMap((e) => e.payload.playerId ?? []), all('sent'), all('concentration')];
  return {
    ...first,
    kind: events.find((e) => e.kind !== 'note')?.kind ?? 'note',
    label,
    ops: events.flatMap((e) => e.ops ?? []),
    payload: { ...(taken != null ? { taken, type } : {}), lines: events.flatMap(oneLine), targets: [...new Set(targets)], ...(players.length ? { players } : {}), ...(sent.length ? { sent } : {}), ...(concentration.length ? { concentration } : {}) },
  };
}

/** Duas contas do mesmo turno, de alvos diferentes, num cartão. */
export function joinTargets(a, b) {
  const both = Object.fromEntries(['targets', 'players', 'concentration'].map((k) => [k, [...(a.payload[k] ?? []), ...(b.payload[k] ?? [])]]).filter(([, list]) => list.length));
  const joined = joinEvents(a, b);
  return { ...joined, payload: { ...joined.payload, ...both } };
}

/** O mesmo cartão com o que uma segunda conta fez (a salvaguarda que segue o golpe). */
export function joinEvents(event, more) {
  if (!more) return event;
  return { ...event, ops: [...event.ops, ...more.ops], payload: { ...event.payload, lines: [...event.payload.lines, ...more.payload.lines] } };
}

/**
 * A última CD que o mestre anotou para um jogador nesta cena (null sem nenhuma).
 * @param {object} doc o documento de jogo da cena
 * @param {string} player o id do jogador
 */
export function lastPlayerDc(doc, player) {
  const events = (doc?.events ?? []).slice(0, doc?.cursor ?? 0);
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const p = events[i].payload ?? {};
    if (p.playerId === player && p.save?.dc) return num(p.save.dc);
  }
  return null;
}

/** A operação que gasta a reação de um membro (volta no começo da vez dele, nextTurnEvent). */
export const reactionOp = (member) => ({ op: 'spend', member, key: 'reaction' });

/**
 * A salvaguarda que um efeito repete no fim da vez do alvo (Hold Person, Sleep): no sucesso o efeito e as condições dele
 * saem; na falha com etapa (`stage`, o Unconscious do Sleep) a condição seguinte entra e a etapa se gasta.
 * @param {{ state: object, member: string, name: string, label: string, bonus: number, rng?: Function, now?: Date }} opts
 */
export function repeatSaveEvent({ state, member, name, label, bonus, rng, now = new Date() }) {
  const v = memberView(state, member, 0);
  const rep = (v.modifiers ?? []).find((m) => m.label === label)?.repeat ?? { ability: 'wis', dc: 10 };
  const r = memberSave({ name, ability: rep.ability, dc: rep.dc, bonus, view: v, rng });
  const { ops, lines } = repeatSaveOutcome({ state, member, name, label, saved: r.saved });
  return makeEvent('repeatSave', {
    label: `${name}: ${label} save`,
    rolls: r.rolls,
    ops,
    payload: { member, effect: label, saved: r.saved, lines: [r.line, ...lines] },
  }, now);
}

/** O que a salvaguarda repetida faz: { ops, lines }. */
export function repeatSaveOutcome({ state, member, name, label, saved }) {
  const v = memberView(state, member, 0);
  const mod = (v.modifiers ?? []).find((m) => m.label === label);
  const ops = [];
  const lines = [];
  if (saved) {
    ops.push({ op: 'effect', member, name: label, on: false });
    for (const c of mod?.conditions ?? []) if (v.conditions.includes(c)) ops.push({ op: 'condition', member, name: c, on: false });
    lines.push(`${label} ends`);
  } else if (mod?.stage) {
    ops.push({ op: 'condition', member, name: mod.stage, on: true });
    ops.push({ op: 'effect', member, name: label, on: true, modifier: { ...mod, stage: null, conditions: [...(mod.conditions ?? []), mod.stage] } });
    lines.push(`${name}: ${mod.stage}`);
  }
  return { ops, lines };
}

/**
 * Os saves de concentração que os danos gravados ainda pedem (o membro ainda se concentra naquilo e ninguém rolou depois).
 * @param {object} doc o documento de jogo da cena
 * @param {object} state o estado atual
 */
export function pendingConcentrationChecks(doc, state) {
  const events = (doc?.events ?? []).slice(0, doc?.cursor ?? 0);
  const out = [];
  events.forEach((e, i) => {
    const checks = Array.isArray(e.payload?.concentration) ? e.payload.concentration : [];
    for (const c of checks) {
      const now = memberOf(state, c.member).concentration;
      const rolled = events.slice(i + 1).some((x) => x.kind === 'concentrationCheck' && x.payload?.member === c.member);
      if (now && now.name === c.spell && !rolled && !out.some((o) => o.member === c.member)) out.push(c);
    }
  });
  return out;
}

/**
 * O que lembrar fora da vez (a faixa acima do pod): ações lendárias sobrando, reações do bloco ainda não gastas, os
 * saves de concentração pendentes e as salvaguardas que se repetem no fim da vez que acabou.
 * @param {{ state: object, doc: object, order: object[], statsOf: Function, maxOf: Function }} opts
 * `marksOf(unit)` diz as condições de um jogador, que podem estar na ficha dele; `flightOf(unit)`, se ele voa e quando perdeu o voo ({ flies, dropped }).
 * @returns {{ kind: 'legendary'|'reaction'|'concentration'|'repeat'|'zone'|'burn'|'choke'|'ice'|'wind'|'fall', key: string, label: string, unit?: object, member?: string, dc?: number, effect?: string }[]}
 */
export function offTurnReminders({ state, doc, order, statsOf, maxOf, marksOf = (u) => memberOf(state, u.id).conditions, flightOf = () => null }) {
  if (!state?.combat.on || !order.length) return [];
  const out = [];
  const slots = turnSlots(state, order, maxOf);
  const at = turnSlotIndex(state, slots, maxOf);
  const events = (doc?.events ?? []).slice(0, doc?.cursor ?? 0);
  const lastTurn = events.map((e) => e.kind).lastIndexOf('combat');
  const sinceTurn = lastTurn === -1 ? events : events.slice(lastTurn + 1);
  const prevSlot = at > 0 ? slots[at - 1] : at === 0 && slots.length > 1 ? slots[slots.length - 1] : null;
  const prev = prevSlot?.unit ?? null;
  for (const u of order) {
    if (u.kind === 'player') continue;
    const stats = statsOf(u);
    if (!stats) continue;
    const acting = u.id === state.combat.turn ? turnMemberOf(state, u, maxOf) : null;
    const alive = u.members.filter((m) => m !== acting && !memberView(state, m, maxOf(u)).down);
    if (!alive.length) continue;
    if (stats.legendaryActions > 0) {
      const left = Math.max(...alive.map((m) => stats.legendaryActions - num(memberView(state, m, maxOf(u)).spent.legendary)));
      if (left > 0) out.push({ kind: 'legendary', key: `legendary:${u.id}`, label: `${u.name} · ${left} legendary`, unit: u });
    }
    if (stats.reactions?.length && alive.some((m) => !memberView(state, m, maxOf(u)).spent.reaction)) {
      out.push({ kind: 'reaction', key: `reaction:${u.id}`, label: `${u.name} · ${String(stats.reactions[0].name).replace(/\s*\{@[^}]*\}/g, '').trim()}`, unit: u });
    }
  }
  for (const c of pendingConcentrationChecks(doc, state)) {
    out.push({ kind: 'concentration', key: `concentration:${c.member}`, label: `${c.name} · concentration DC ${c.dc}`, member: c.member, dc: c.dc });
  }
  const place = (s) => (s?.member && s.unit.kind !== 'player' && !memberView(state, s.member, maxOf(s.unit)).down ? { member: s.member, name: slotName(s) } : null);
  out.push(...zoneReminders({
    effects: sceneOf(state).effects,
    slot: place(slots[at]),
    before: place(prevSlot),
    done: (zone, m) => sinceTurn.some((e) => e.payload?.zone === zone && e.payload.targets?.includes(m)),
  }));
  const body = (s) => {
    if (s?.unit.kind === 'player') return { member: s.unit.id, name: s.unit.name, conditions: marksOf(s.unit), flies: !!flightOf(s.unit)?.flies };
    const who = place(s);
    return who && { ...who, conditions: memberView(state, who.member, 0).conditions, flies: flierOf(statsOf(s.unit)?.speed) };
  };
  const felled = new Set(sinceTurn.flatMap((e) => (e.ops ?? []).filter((o) => o.op === 'condition' && o.on && o.member && FALLS.includes(conditionId(o.name)) && !e.payload?.fell).map((o) => o.member)));
  const turnAt = lastTurn === -1 ? 0 : Date.parse(events[lastTurn].at) || 0;
  const landed = (u) => sinceTurn.some((e) => (e.payload?.playerId === u.id || e.payload?.players?.includes(u.id)) && e.payload.sent?.some((x) => x.ask.fell));
  const dropped = (s) => s.unit.kind === 'player' && (flightOf(s.unit)?.dropped ?? 0) > turnAt && !landed(s.unit);
  out.push(...placeReminders({
    places: placesOf(state),
    slot: body(slots[at]),
    before: at === 0 && state.combat.round <= 1 ? null : body(prevSlot),
    fallen: slots.filter((s) => dropped(s) || (s.unit.kind !== 'player' && felled.has(s.member) && flierOf(statsOf(s.unit)?.speed))).map(body).filter(Boolean),
    done: (key) => sinceTurn.some((e) => e.payload?.trial === key),
  }));
  if (prev && prev.kind !== 'player') {
    for (const m of prevSlot.member ? [prevSlot.member] : prev.members) {
      const v = memberView(state, m, maxOf(prev));
      if (v.down) continue;
      for (const mod of v.modifiers ?? []) {
        if (!mod.repeat) continue;
        const done = sinceTurn.some((e) => e.kind === 'repeatSave' && e.payload?.member === m && e.payload?.effect === mod.label);
        if (done) continue;
        const who = slotName({ unit: prev, member: m });
        out.push({ kind: 'repeat', key: `repeat:${m}:${mod.label}`, label: `${who} · ${mod.label} save (${abilityName(mod.repeat.ability)} ${mod.repeat.dc})`, member: m, effect: mod.label, name: who });
      }
    }
  }
  return out;
}

/** Os ids dos jogadores entre os alvos (os sem membro, com a chave do alvo). */
function playerKeys(targets) {
  return targets.filter((t) => !t.member && t.key).map((t) => String(t.key));
}

const SCENE_KINDS = new Set(['secret', 'hazard', 'clock']);

/**
 * De quem é um card da cena: as chaves dos membros e os ids dos jogadores que agem nele ou são alvo (vazio nos cards da
 * cena e no "Combat starts").
 * @param {object} event
 * @param {{ id: string, kind: string, name: string, members: string[] }[]} [groups] os grupos da cena (o nome do jogador)
 * @returns {string[]}
 */
export function eventActors(event, groups = []) {
  const p = event?.payload ?? {};
  if (!event || SCENE_KINDS.has(event.kind) || p.scene || p.started) return [];
  const out = new Set();
  const add = (k) => {
    if (k != null && k !== '') out.add(String(k));
  };
  for (const o of event.ops ?? []) {
    if (o.member) add(o.member);
    else if (o.op === 'initiative' || o.op === 'attitude') add(o.group);
  }
  for (const k of [p.member, p.source, p.playerId, p.turn, p.influence?.group]) add(k);
  if (p.attackKey) add(String(p.attackKey).slice(0, String(p.attackKey).lastIndexOf('|')));
  for (const k of [...(Array.isArray(p.targets) ? p.targets : []), ...(Array.isArray(p.players) ? p.players : [])]) add(k);
  if (Array.isArray(p.concentration)) for (const c of p.concentration) add(c?.member);
  const players = groups.filter((g) => g.kind === 'player');
  for (const name of [p.player, p.influence?.player]) if (name) add(players.find((g) => g.name === name)?.id);
  if (!out.size && event.label) {
    const label = String(event.label);
    const names = groups.flatMap((g) => (g.kind === 'player' ? [[g.name, g.id]] : [[g.name, g.id], ...g.members.map((m) => [memberLabel(g, m), m])]));
    const hit = names
      .filter(([n]) => n && (label === n || label.startsWith(`${n}:`) || label.startsWith(`${n} `)))
      .sort((a, b) => b[0].length - a[0].length)[0];
    if (hit) add(hit[1]);
  }
  return [...out];
}

/**
 * Se um card é do ator em foco: o membro escolhido, ou qualquer membro da unidade (e o id dela).
 * @param {string[]} actors o eventActors do card
 * @param {{ id: string, members: string[] }} unit
 * @param {string|null} [member]
 */
export function eventAbout(actors, unit, member = null) {
  const keys = member ? [member] : [unit.id, ...(unit.members ?? [])];
  return actors.some((a) => keys.includes(a));
}

const SECTION_ECONOMY = { actions: 'action', bonus: 'bonus', reactions: 'reaction' };
const ECONOMY_KINDS = new Set(['action', 'bonus', 'reaction']);

/** A seção e o membro de uma chave "membro|seção:i" (ou só "seção:i"). */
function keyParts(key, member = null) {
  const text = String(key ?? '');
  const at = text.lastIndexOf('|');
  return { member: at === -1 ? member : text.slice(0, at), section: (at === -1 ? text : text.slice(at + 1)).split(':')[0] };
}

/**
 * O gasto do turno de um card: [{ actor, kind }] (a chave do membro ou o id do jogador; 'action', 'bonus' ou 'reaction').
 * @param {object} event
 * @param {object[]} [groups] os grupos da cena (o nome do jogador vira o id)
 * @param {Map<string, string>} [lastKind] o gasto do último ataque por chave (o card de dano segue o ataque dele)
 */
export function economyOf(event, groups = [], lastKind = new Map()) {
  const p = event?.payload ?? {};
  if (!event) return [];
  const out = [];
  const add = (actor, kind) => {
    if (actor && ECONOMY_KINDS.has(kind) && !out.some((o) => o.actor === actor && o.kind === kind)) out.push({ actor: String(actor), kind });
  };
  const reacted = new Set();
  for (const o of event.ops ?? []) {
    if (o.op === 'spend' && o.key === 'reaction' && o.member) {
      add(o.member, 'reaction');
      reacted.add(String(o.member));
    }
  }
  const players = groups.filter((g) => g.kind === 'player');
  const player = p.playerId ?? (p.player ? players.find((g) => g.name === p.player)?.id : null);
  if (player && p.logged) {
    add(player, p.economy ?? (p.reaction ? 'reaction' : 'action'));
    return out;
  }
  const key = p.attackKey ?? p.actionKey;
  const parts = key ? keyParts(key, p.member ?? null) : { member: p.member ?? null, section: null };
  const who = parts.member ?? p.member;
  if (!who || reacted.has(String(who))) return out;
  if (event.kind === 'damageRoll') {
    if (p.attackKey && lastKind.has(String(p.attackKey))) add(who, lastKind.get(String(p.attackKey)));
    else add(who, p.economy ?? SECTION_ECONOMY[parts.section]);
    return out;
  }
  if (p.economy) add(who, p.economy);
  else if (event.kind === 'cast') add(who, (p.lines ?? []).includes('Reaction') ? 'reaction' : p.way === 'Legendary action' ? null : 'action');
  else if (event.kind === 'attack' || event.kind === 'use') add(who, SECTION_ECONOMY[parts.section]);
  return out;
}

/**
 * O que cada membro e cada jogador já gastou desde o começo da vez dele, em combate (vazio fora dele).
 * @param {{ events: object[], cursor: number }} doc
 * @param {{ id: string, kind: string, name: string, members: string[] }[]} groups
 * @returns {Record<string, { action: boolean, bonus: boolean, reaction: boolean }>}
 */
export function turnEconomy(doc, groups = []) {
  const events = (doc?.events ?? []).slice(0, doc?.cursor ?? 0);
  let start = -1;
  let on = false;
  const turnAt = new Map();
  events.forEach((e, i) => {
    for (const o of e.ops ?? []) {
      if (o.op !== 'combat') continue;
      if (o.on === true) {
        start = i;
        on = true;
        turnAt.clear();
      } else if (o.on === false) on = false;
      if (o.turn != null && (o.round != null || o.on === true) && !e.payload?.back) turnAt.set(String(o.member ?? o.turn), i);
    }
  });
  if (!on || start === -1) return {};
  const groupOf = new Map();
  for (const g of groups) for (const m of g.members ?? []) groupOf.set(m, g.id);
  const since = (actor) => Math.max(start, turnAt.get(actor) ?? -1, turnAt.get(groupOf.get(actor)) ?? -1);
  const out = {};
  const lastKind = new Map();
  for (let i = start; i < events.length; i += 1) {
    const e = events[i];
    const marks = economyOf(e, groups, lastKind);
    if (e.kind === 'attack' && e.payload?.attackKey && (marks.length || e.payload.economy)) lastKind.set(String(e.payload.attackKey), marks[marks.length - 1]?.kind ?? null);
    for (const { actor, kind } of marks) {
      if (i <= since(actor)) continue;
      const row = out[actor] ?? (out[actor] = { action: false, bonus: false, reaction: false });
      row[kind] = true;
    }
  }
  return out;
}
