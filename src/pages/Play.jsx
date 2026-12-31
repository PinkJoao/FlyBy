// =============================================================================
// Play: o modo jogo da página do personagem
// =============================================================================
// O QUE FAZ
//   O play mode, o modo JOGO da página do personagem
//   (pages/Character: o seletor Sheet | Play no topo): lê o mesmo
//   personagem e a mesma derivação, mais o catálogo de jogo (engine/playCatalog) e
//   o documento de jogo (usePlaySheet).
//   Topo e testes: o topo (retrato, nome, HP, CA, iniciativa, deslocamento, PB), os
//   testes (atributos, saves, perícias, iniciativa), os ataques com acerto e
//   dano, o diálogo de rolagem e o histórico com desfazer e refazer.
//   PV: o HP é um botão (dano, cura, temporário, engine/playHealth); a
//   faixa de estado mostra a morte (os pips e o teste), a concentração (começar,
//   o save, terminar) e os descansos curto e longo (engine/playRest).
//   Recursos: a aba Features (pools com ajuste, ações de feature com consumo
//   automático, recuperações especiais, engine/playUse) e a aba Spells (slots,
//   lançar escolhendo a forma, e o ataque, o dano e a cura da magia no círculo
//   lançado, engine/playCast).
//   Efeitos: condições e efeitos (engine/playEffects), hoje em cards próprios; cada
//   rolagem leva os efeitos que valem para ela (o diálogo mostra cada um para
//   desligar); a CA e o deslocamento já saem com eles.
//   Tiles: o topo é o da ficha, os tiles (iniciativa,
//   HP, CA, movimento: PlayTiles), os atributos em mini cards (AbilityCards) e o
//   painel de proficiências da própria ficha (ProficienciesCard).
//   Inventário e combate: a aba Inventory (consumíveis, munição, cargas, moedas, engine/
//   playInventory) e o combate leve (iniciativa, rodada, economia do turno e
//   durações em rodadas, engine/playCombat) numa barra na faixa de estado.
//   O card de HP expande com Heal, Hurt e Hit dice, o de movimento com
//   Move e Dash; Conditions e Effects viram cards expansíveis abaixo do de
//   proficiências, e saves, perícias e ferramentas desse card rolam ao toque.
//   A aba Actions são as ações básicas do
//   livro (ActionsTab, engine/playBasicActions) que o personagem tem o que fazer,
//   com os custos dele; tocar abre o ActionPanel (o custo e o meio), e takeAction
//   executa pelo fluxo que já existe (rollAttack, castSpell, rollTest, moveFeet,
//   consumeItem, applyFeature); o painel abre sempre. O custo que vem de
//   uma feature com gasto (o Focus do monge) vai NUM evento só com a ação (withOps):
//   em dois, o segundo partiria do estado antigo e apagaria o custo marcado pelo
//   primeiro. A lista de ataques solta saiu: ela é o "como" da ação Attack.
//
// FUNÇÕES
//   PlayInner(props): o modo jogo, com o personagem garantido (quem carrega é a
//     pages/Character); os descansos e a coluna do histórico entram por portal nos
//     lugares dela (`levelSlot`, `sideSlot`, e `lifeSlot`: os golpes, as marcas e os medalhões sobre o retrato).
//     roll(build, dialog, quick): pergunta (ou não), rola, grava e mostra; o gasto dos
//       extras ligados (Peerless Skill, Eldritch Smite) vai no mesmo evento.
//     rollTest(test, name, quick), rollAttack(attack, quick, spend),
//       rollDamage(attack, opts, quick): os três tipos de rolagem da C2.
//     damageFromHistory(attackKey, opts): o "Roll damage" do cartão do ataque; a magia de círculo não está
//       na lista de ataques e é achada nas magias, no círculo gravado.
//     rollPieces(group, origin, spell, pay): gasta um ou dois pedaços da magia (os meteoros do Melf's) e
//       rola o dano de cada um, no lançamento e na instância leve; o último acaba a magia e a concentração
//       nela. O extra de uma rolagem por lançamento (Empowered Evocation) já usado fica no
//       grupo (`castUsed`, pela op do próprio dano) e sai desligado nos meteoros seguintes.
//     lightRoll(group, kind), lightKinds(group): a rolagem da instância leve,
//      a da magia no círculo gravado, com o custo que a prosa diz.
//     transformWildShape(feature), pickForm(m), revertForm(): a forma: o
//       Wild Shape pelas formas conhecidas, a magia de transformação pelo painel
//       seletor, e sair dela; o catálogo da tela é o da forma (formCatalog, por `screenCatalog`). O mesmo
//       painel escolhe a criatura do Find Familiar (`formPick.summon`).
//     historyLive: o estado vivo dos cards do histórico (os summons em campo, o
//       evento da forma atual, Dismiss e Revert por ali).
//     summonHp(group, member, kind) (os painéis Heal e Hurt do jogador), summonRoll(view, action, kind),
//       summonFromFeature(feature), dismissSummon(group): a aba Summons: PV de um membro, o ataque e o
//       dano de uma ação (sem os efeitos do jogador) e dispensar. Ao conjurar uma
//       magia com `miscTags` SMN, o bestiário carrega e o CastPanel oferece invocar
//       (o Find Familiar, as feras de ND 0); a feature de companheiro tem "Summon"; a
//       regra de turno vem da prosa e aparece na linha dos summons do combate.
//     attackFromInventory(attack): o "Attack" de uma arma na aba Inventory.
//     historySource(event), canReadHistory(event), readFromHistory(event) (no PlayInner): o que um card do
//     histórico abre, se abre, e a descrição da magia ou da feature.
//     historyPreview(event): TODO card abre algo: a magia ou a feature, o
//       item (pelo `uid` ou pela arma do ataque), a condição, a criatura da forma, a magia de um efeito e, fora
//       da ficha, a regra do glossário do que aconteceu (Short Rest, Long Rest, Hit Point Dice, a perícia do
//       teste...); sem regra, uma descrição do que foi gravado.
//     Na sessão, o que se dá a outro (engine/gifts): giveItem(entry), giveInspiration(), giveHelp(item, r, cost, extra); a magia pergunta quem em
//       castSpell, o recurso em applyFeature, a poção em consumeItem e o efeito à mão em addCustomEffect. tagged(cast): a concentração com o nome do lançamento.
//     attackNotes(attack, catalog): as notas do ataque (a da arma e a da Weapon Mastery).
//     shieldNote(attack, catalog): o aviso da arma Two-Handed com o escudo na mão.
//     shownTestExtra(state, catalog): o que a rolagem de cada salvaguarda e perícia soma, ligado e
//       fixo, além do número da ficha (a Aura of Protection).
//     askEffectChoice(title, choice, confirmLabel): a escolha do efeito curado da magia (botões até cinco, lista
//       acima), no lançamento e no efeito que outro pôs.
//     attackOrDamage(attack, kind, cost, extraOps), withAmmo(event, attack): o ataque ou o dano de uma arma, pelo botão tocado;
//      a munição no mesmo evento (nada com Settings > Track ammunition desligado).
//     graze(event): o dano do Graze depois de um erro (engine/mastery).
//     hitSpellsOf(attack), castOnHit(attack): as magias que somam a um acerto, e lançar uma. struckBy(name, aim): quem levou o golpe de onde a
//     feature vem. moveCtx(): o que a janela de andar precisa. (engine/timely)
//     damageOf(event, critical), resultSteps(event): o dano que segue um ataque, e o próximo passo no cartão do resultado.
//     attackPlan(attack), damagePlan(attack, opts): o que cada rolagem põe na janela; straight(plan): a conta dela no botão que já rola, ou null se há o que
//       escolher. attackAgain(event): a janela do golpe seguinte, com a arma e o alvo marcados. askedPlan(ask): o mesmo para o teste que o mestre pediu.
//     fireShots(atk, name, noun, aimed): os projéteis já com alvo (ShotField). ridersOf(event), spendRider(rider, at): o que o acerto permite, no cartão
//       (engine/timely, hitRiders).
//     featureEffectFromHistory(event): o dano ou a cura de uma feature que rolou só o
//       ataque, sem gastar de novo.
//     changeRoll(event): o "Change" de qualquer rolagem: o resultado mudado à mão, no mesmo card (engine/rollEdit), e a mesa avisada.
//     rerollFromHistory(event): o "Reroll" do card do teste e do ataque: pergunta a regra
//       (engine/playRerolls) e grava a nova rolagem com o gasto dela.
//     rerollDiceFromHistory(event): o "Reroll dice" do card do dano e da cura: a regra, os
//       dados (askRerollDice) e o evento novo.
//     openTab(tab): troca de aba lembrando a direção (para o painel entrar do
//       lado certo).
//     moveCursor(fn, verb), undo(), redo(): mexem no cursor e avisam um
//       conflito de inventário.
//     record(event, cost, opts): grava (marcando o custo do turno, em combate) e mostra; uma rolagem passa pelo
//       useRollDesk (o dado e o cartão do resultado, no centro), o resto é o aviso no pé.
//     openHp({ top }): a janela dos PV, com os números de um toque (`top`: aberta pela linha do topo, com a volta ao alto); openHeal(), openHurt(), openHitDice(): os painéis dela; com
//       concentração, o dano já pede o save.
//     rollDeathSave(quick), rollConcentration(dc, quick), askConcentrationSave(),
//       startConcentration(), endConcentration(): morte e concentração.
//     shortRest(), longRest(): os descansos; learnOnRest(rule, now, replace), relearn(rule): o que se aprende até o próximo (o Trance).
//     applyFeature(action, activity), special(action, rule): usar uma feature e as
//       recuperações especiais.
//     logFeature(feature, spend): o "Log to history" de uma feature (o detalhe, o Use
//       da que só a prosa diz que gasta, o Use do pool sem activity); em combate, com
//       mais de um custo, pergunta qual. Com o registro curado
//       (playFeatureRolls), liga o efeito (Reckless Attack) ou gasta e mostra
//       a salvaguarda (Stunning Strike). O gasto variável (`amount` { min, max }, o Touch of
//       the Long Death de 1 a 10 Focus) é perguntado numa lista antes de gravar.
//     adjustByHand(resource): o ajuste do mestre (o que resta ou o máximo) pelo
//       ResourcePanel, aberto pelos contadores das abas Features, Spells e Inventory.
//      O catálogo da tela já vem com o máximo ajustado
//       (withResourceMax), então toda aba e todo evento leem o mesmo número.
//     checkAbility(ability), saveAbility(ability, quick): o Check (o seletor de
//       perícia e então a rolagem) e o Save de um card de atributo.
//     rollAsked(ask): a salvaguarda ou o teste que o mestre pediu pela sessão (useTableAsks).
//     pickCondition(raw), conditionInfo(id): a condição escolhida no painel seletor
//       (a concentração pergunta no quê) e a regra dela.
//     pickEffectSource(source): o causador escolhido no Add effect (o efeito
//       curado entra sozinho; o resto abre o efeito próprio já preenchido).
//     addCustomEffect(): o efeito próprio (o do mestre).
//     addCondition(), setCondition(id, level), addEffect(), removeEffect(id):
//       condições e efeitos.
//     castSpell(origin, spell), spellRoll(spellKey, level, kind): lançar (com o gasto
//       do turno escolhido entre os de spellCosts, e o recurso dele),
//       rollSpellHeal(origin, spell, level): lançar e as rolagens da magia. A magia cujo dano só vem
//       depois (`damage.later`: Hunter's Mark, Hex, Produce Flame, Flaming Sphere) não abre a rolagem
//       quando outro caminho a rola (o efeito curado no dano, a instância leve).
//     rollShots(origin, spell, level, shots): os projéteis da magia (Eldritch Blast, Scorching Ray: um
//       ataque por raio; Magic Missile: o dano por alvo, quantos dardos em cada); o
//       extra de uma rolagem por lançamento só vem ligado na primeira em que entrou.
//     useZone(origin, spell): o "Use" da magia de área ativa (encerrar, lançar de novo, o dano de novo); o lançamento dela não abre a rolagem.
//     zoneDamage(atk, spell, opts): o dano de novo dela (também pelo "Roll damage" do histórico): o extra de
//       uma rolagem por lançamento já usado fica na zona (`zoneUsedOps`) e vem desligado.
//     consumeItem(entry): usar um item do inventário.
//     startCombat(quick), nextTurn(), endCombat(): o combate.
//     slotInfo, pickSlot(slot): o que a ação, a bônus e a reação pagam, e o toque nos
//       botões de combate (CombatControls).
//     rollInitiative(quick): o tile: fora de combate começa um; nele, só rola.
//     react(): a reação a um golpe da mesa: usou uma ou desistiu.
//     standUp(): levanta do Prone gastando os pés.
//     moveFeet(dash): o Move e o Dash do card de movimento (quantos pés).
//     rollTool(name): o teste de uma ferramenta, com o atributo escolhido. toolTest(id, ability): a descrição dele. testEffects(test): os
//       efeitos de um teste, com a vantagem da perícia na ferramenta. holdOn(attack, kind, cost, ops): o Grapple e o Shove (engine/unarmed).
//   withOps(event, ops): o evento com operações a mais na frente (o gasto de Focus
//     ou dos usos da feature que deu o custo alternativo, num evento só).
//   chosenOptions(character, db): as opções de classe escolhidas, resolvidas (as formas especiais
//     de familiar do Pact of the Chain saem do texto delas).
//   toastOf(event), toastNumber(event): o aviso de um evento e o número dele.
//
// DECISÕES E ARMADILHAS
//   - O estado da arma (engine/playWeapons): a magia de arma pede a arma (`pickWeapon`) e, se
//     houver, o tipo; o IMBUE e o CREATE gravam um efeito com `weapon` no evento do lançamento (com a
//     concentração da magia); o STRIKE abre o ataque com a arma escolhida (`strikeAttack`). A feature
//     com activity (Sacred Weapon) faz o mesmo no `applyFeature`; a sem activity (Blessing of the
//     Forge, Hex Warrior) pelo "Use" da linha (`useWeaponFeature`). Os diálogos de ataque e de dano
//     mostram a nota da arma e a da Weapon Mastery (`attackNotes`).
//   - A instância leve tem "Use" quando a prosa dá um custo e não há o que rolar
//     (Eyebite) ou ela se move (`light.moves`: mover a Spiritual Weapon sem atacar); o "again" pode ser um ataque (`light.repeat.attack`: Storm Sphere, Wall of
//     Light); o dano do Transfix e do Songal's cai sem gasto (FREE_LIGHT_ROLLS). `historySource` diz o que o
//     card do histórico abre (a magia também pelo `attackKey`), e `canReadHistory` só acende o que abre.
//   - O Blessing of the Forge pergunta arma ou armadura (`armorOption`; a armadura é um efeito
//     de +1 de CA, `armorBlessing`); o Two-Weapon Fighting com arma Nick não gasta a ação bônus; o Cleave
//     é uma variante do ataque (`withMasteryAttacks`); o Magic Stone cria a pedra com o ataque de magia
//     do lançador (`origin`); o "again" do Witch Bolt rola só o dano automático (`light.repeat`). O card
//     do histórico abre a descrição (`readFromHistory`) e destaca a opção usada (`payload.option`).
//   - O "Bond" do Pact of the Blade: um botão por arma carregada, "Conjure a weapon" abre o
//     painel seletor de armas (só as que o pacto deixa invocar, `pactChoices`) e "End the bond"; a lista
//     nativa de 34 armas saiu (UI-PATTERNS: escolher é pelo painel).
//   - A STRIKE (Booming Blade, Green-Flame Blade, True Strike) pergunta também pelo dano à parte ("If it moves",
//     "Second creature": `strikeSecondary`), e o "Roll damage" do card dela reconstrói o ataque pela chave
//     (`strikeFromKey`) e pergunta qual dano (o acerto ou o à parte); a rolagem que é dano da cantrip leva
//     `cantripRoll`, e o Agonizing Blast a reconhece.
//   - O "Create" do Replicate Magic Item (`replicateItems`): dois campos de plano (o segundo
//     opcional, planos diferentes), o máximo da coluna Magic Items; o atunamento só com lugar livre.
//   - A magia de item (Wand of Web, Ring of Jumping) lança pelas cargas ou pelos usos do item, nunca pelos
//     espaços (`castWays`); a CD e o ataque vêm da origem `item` do catálogo.
//   - O autobuff que pede uma escolha (Guidance, Enhance Ability, Protection from Energy, Enlarge/Reduce, Fire
//     Shield) pergunta depois do diálogo de lançar, só quando o efeito vale para o personagem (`spellEffectChoice`;
//     até cinco opções em botões, mais numa lista); a escolha vai ao `castEvent`.
//     A magia de efeito em outro (Guidance, Barkskin) sempre abre o diálogo de lançar, mesmo a cantrip de forma
//     única: é nele o "It includes me".
//   - Guardar magia: com um item que guarda (Ring of Spell Storing) e lugar para o círculo, o
//     diálogo de lançar abre e oferece "Store it in"; guardar grava só o gasto e a magia no item
//     (`storeSpellEvent`). A guardada lança no círculo dela com a CD, o ataque e o modificador de quem a
//     guardou (a origem trocada antes do `castEvent`) e sai do item na mesma ação (`takeStoredOp`).
//   - O histórico é uma COLUNA ao lado da página a partir de 1140px (WIDE_QUERY,
//     o mesmo número do Play.module.css) e, mais estreito, uma GAVETA aberta pelo
//     botão da barra do pé (CombatBar, no lugar da aba), que os
//     cartões da mesa podem cobrir. Depois de cada rolagem, um aviso
//     curto embaixo mostra o total (some sozinho; tocar abre o histórico).
//   - Desfazer e refazer moram no HISTÓRICO (chat/ChatPanel): no topo da
//     coluna e da gaveta, ao lado do que eles mexem. O topo da página fica com
//     o voltar e o menu, como na ficha.
//   - O PERFIL é o da página (CharacterIdentity), o mesmo da ficha e
//     editável aqui também; no lugar do controle de nível entram os botões Short
//     rest e Long rest (`levelSlot`).
//   - O LAYOUT é o da ficha: a página, o topo, os tiles e atributos no
//     .header da ficha, o painel de proficiências no .stack, a barra de abas, o
//     painel que entra deslizando (slideClass) e o arrastar para trocar de aba
//     (useSwipeNav), tudo com as classes da própria ficha. Só o perfil, a faixa de
//     estado (condições, efeitos, combate) e o histórico são do play mode; a
//     coluna do histórico é posta pela pages/Character (sideSlot).
//   - O play mode é um recurso EXPERIMENTAL: sem "Features in
//     development" ligado não há seletor nem botão Play, e /play/:id vira a ficha.
//   - Os atributos são os mini cards da ficha (AbilityCards, o mesmo CSS): aberto,
//     Check leva ao seletor de perícia (SkillCheckPanel, com os bônus em fixos,
//     rolados e condicionais) e Save à rolagem. Não há mais aba Checks.
//   - `data-flip` marca o que a troca de modo anima (pages/Character): os
//     descansos, as proficiências, a faixa de estado, a barra de abas e o painel.
//   - Ficha e jogo são MODOS da mesma página: o voltar leva à lista de
//     personagens, e o menu é o da página, o mesmo da ficha.
//   - Rolar a iniciativa É começar o combate: o tile Roll initiative substitui o
//     antigo "Start combat"; em combate, ele só rola (o combate segue).
//   - O play mode NÃO edita decisões de build: elas são do
//     modo ficha.
//   - Dano sofrido com concentração abre logo o save de CON com a CD (como o
//     aviso do Foundry); cancelar deixa o botão no cartão do dano para depois.
//   - O Hurt do card de HP não tem tipo de dano: só o número e se corta
//     o máximo. Os dados de vida pelo card rolam sem diálogo de rolagem (são vários
//     de uma vez) e vão inteiros para o evento.
//   - Condições e efeitos: o Add condition e o Add effect abrem o
//     PAINEL SELETOR do app (SelectorPanel, `picker`), com as entities condition
//     (condições, status e doenças) e effectSource (o causador). A concentração
//     mora no card de condições; a faixa de estado só aparece com a morte ou o
//     combate.
//   - Ferramenta: o 2024 não fixa o atributo, então o jogador escolhe (Destreza
//     primeiro, a mais comum nas ferramentas de ladrão e afins).
//   - Descanso com 0 HP: a regra exige 1 HP, então a tela PERGUNTA (liberdade com
//     aviso). O longo mostra o que vai voltar antes de gravar.
//   - Usar uma feature sem nada a escolher (um utilitário que só gasta) grava
//     direto; com escala, slot, cura ou rolagem, o UsePanel pergunta antes.
//     Faltando recurso, a tela pergunta (liberdade com aviso).
//   - Depois de lançar, a rolagem da magia já abre: o ataque, se ela ataca; senão o
//     dano, ou a cura. Cancelar deixa os botões no cartão da magia.
//   - Os efeitos de uma rolagem saem do estado de AGORA: a rolagem aberta logo
//     depois de lançar uma magia não vê o efeito que essa magia acabou de ligar
//     (a próxima já vê). O atalho (Shift, no desktop) usa o padrão de cada um.
//   - O ataque da lista de ataques (spend) gasta a ação e 1 munição; o que abre
//     sozinho depois de lançar uma magia não marca de novo (a magia já marcou).
//     Uma feature marca o custo da activity; uma magia, o tempo dela; a poção, a
//     ação bônus. Fora de combate nada disso é marcado.
//   - Uma poção de cura pergunta se é bebida ou dada: dada, rola a cura no
//     cartão e não mexe no HP.
//   - O tour `play-start` abre na 1a visita; o de cada aba (PLAY_TAB_TOUR) na 1a abertura dela e, se
//     outro tour estava aberto, quando ele termina (o efeito lê o `tourId` do store); o `play-combat`, no 1o
//     combate (a barra só existe então). O da aba Spells só com magia (`hasSpells`), como na ficha. O histórico leva a
//     mesma âncora na coluna e no botão.
//   - O aviso diz "Critical" só num ataque (ou no dano dele); outro 20 natural sai
//     como "Natural 20", como no histórico.
//   - toastNumber escolhe o número do aviso pelo tipo do evento (o total da
//     rolagem, o dano sofrido, a cura, o temporário).
//   - O aviso some enquanto um diálogo está aberto: o lançamento de uma
//     magia de ataque grava o evento e logo pergunta o que rolar, e o aviso "Fire Bolt"
//     ficava solto embaixo do diálogo que já diz o mesmo.
//   - O catálogo é derivado de novo só quando o personagem muda; o estado de
//     jogo muda a cada evento e nunca recalcula o catálogo.
//   - Um erro do dado físico (um 7 num d6) vem do dice.js ao rolar; vira um
//     alerta e nada é gravado.
// -----------------------------------------------------------------------------

import { SURPRISED, isMelee, rangeEdges, targetEdges } from '../engine/situation';
import { rollEdges } from '../engine/surroundings';
import { burnRoll } from '../engine/trials';
import { bodyActs } from '../components/play/bodyActs';
import { showPlace } from '../components/common/placeDialog';
import Reshape from '../components/common/Reshape';
import FoldedSheet from '../components/common/FoldedSheet';
import { acRows } from '../components/common/acRows';
import { pageTop } from '../components/common/pageTop';
import TabBar from '../components/common/TabBar';
import { PHONE_QUERY, WIDE_QUERY } from '../breakpoints';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../data/dataContext';
import usePlaySheet from '../hooks/usePlaySheet';
import useTableActs from '../hooks/useTableActs';
import { askEvents, askText, skillCode } from '../engine/sessionAsk';
import { GIVE_INSPIRATION, giftOfFeature, giftOfSpell, helpAsks, itemAsk } from '../engine/gifts';
import { useSwipeNav } from '../hooks/useSwipeNav';
import useMediaQuery from '../hooks/useMediaQuery';
import { directionOf, slideClass } from '../motion';
import { transformRuleOf, transformOps, revertOps, formTempHp, formStats, formEligible, wildShapeOf, formEventId } from '../engine/playForms';
import creatureEntity, { beastFormEntity } from '../selector/entities/creature';
import {
  vitals as vitalsOf, nextCuts, healEvent, tempHpEvent, maxHpEvent, hurtEvent, deathSaveEvent, concentrationEvent, concentrationCheckEvent,
} from '../engine/playHealth';
import { shortRestEvent, longRestEvent, hitDiceLeft, hitDiceEvent } from '../engine/playRest';
import { learnedNow, restProficiencies, restProficiencyModifier } from '../engine/restLearn';
import { emptyPlayState, makeEvent, hpView, remainingOf } from '../engine/playState';
import { pactChoices, pactEvent, hasPactOfTheBlade } from '../engine/playPact';
import { weaponRuleOf, eligibleWeapons, weaponModifier, strikeAttack, strikeFromKey, masteryNote, armorBlessing, itemExtraEffects } from '../engine/playWeapons';
import { activityEvent, featureModifierOps, apotheosisApplies, activityLabel, slotRecoveryEvent, slotRecoveryShort, fontOfMagicEvent, adjustResourceEvent, setResourceEvent, featureLogEvent, resolveCosts, left as leftOf } from '../engine/playUse';
import { featureCosts } from '../engine/playFeatures';
import { featureUseOf, riderSpendOps } from '../engine/playFeatureRolls';
import { inspirationEvent, rerollOptions, rerollEvent, rerollDiceOptions, rerollDiceEvent, rerollableDice } from '../engine/playRerolls';
import { shotShares, splitShots, castWays, castEvent, spellAttackOf, healParts, spellHealEvent, castTriggers, spellRecallEvent, slotRegainEvent, isZoneSpell, activeZone, endZoneEvent, zoneUsedOps, spellTempFormula, projectileCount, timesFormula, moveMarkEvent } from '../engine/playCast';
import {
  rollEffects, applyEffects, featureModifier, effectiveAc, effectiveSpeed, effectiveSpeeds, effectiveSenses, conditionEvent, modifierEvent, removeModifierEvent, conditionId, sourceModifier, makeModifier, effectiveDefenses, conditionList, fixedRollBonus, attackRollContext, defaultGrip, spellModifier, spellEffectChoice, spellEffectReplacesRoll, spellMarks, castOnceEffects, woundedEffects,
  effectsByAim,
} from '../engine/playEffects';
import { grazeEvent, grazeText, masteryOf, vexOps } from '../engine/mastery';
import { hideOps, reveal } from '../engine/hiding';
import { canEditRoll, editedRoll, shownTotal } from '../engine/rollEdit';
import { fits } from '../engine/reactions';
import { plainText } from '../engine/playFeatures';
import { featureIcon } from '../selector/featureIcon';
import { playDocs } from '../store/liveDocs';
import { refulfil } from '../store/sheetDesk';
import { clockOf } from '../engine/sessionTable';
import { soloClock, untilText } from '../engine/until';
import { testParts, rollTestEvent, rollAttackEvent, damageParts, rollDamageEvent, canCrit, lastAttackCritical, withDiceMax } from '../engine/playActions';
import { itemUseEvent, ammoOps, itemCostOf, healOf, quantityOp, rawEntry, replicateEvent, storeSpellEvent, takeStoredOp } from '../engine/playInventory';
import {
  ECONOMY, SPENDS, startCombatEvent, nextTurnEvent, endCombatEvent, economyEvent, economyOp, extraActionOp, costOfActivation, withRounds, roundsOf,
  movementLeft, moveEvent, standFeet, standUpEvent, dashEvent, readyEvent, readiedReactionEvent,
} from '../engine/playCombat';
import { jumpReach, moveText, moveWays } from '../engine/playMove';
import { HOLDS, attackByKey, holdDc, holdEvent } from '../engine/unarmed';
import { isTool, toolSkillEffects } from '../engine/toolSkills';
import { askHp, askHeal, askHurt, askHitDice, askShortRest, askUse, askCast, askSlotRecovery, askFontOfMagic, askModifier, askSkillCheck, askMove, askAction, askSlot, askCost, askResource, askRerollDice, askRollChange, askWho, askUntil, askHold } from '../components/play/playDialogs';
import RestLearnPanel from '../components/play/RestLearnPanel';
import ActionsTab from '../components/play/ActionsTab';
import { actionContext, attackProgress, attackStepOp, basicActionList, costAvailable, offhandAttack, slotChoices, spellCosts } from '../engine/playBasicActions';
import FeaturesTab from '../components/play/FeaturesTab';
import SpellsTab from '../components/play/SpellsTab';
import InventoryTab from '../components/play/InventoryTab';
import SummonsTab from '../components/play/SummonsTab';
import useRollDesk from '../hooks/useRollDesk';
import { turnList } from '../engine/turnList';
import { allyEvent } from '../engine/allies';
import { hitRiders, hitSpells, letdown, ridesHit, slotSpent, sneakEffects, sneakOn, struckLast } from '../engine/timely';
import TurnSweep from '../components/play/TurnSweep';
import RollResult from '../components/play/RollResult';
import { damageText } from '../components/play/attackText';
import { mustAsk } from '../engine/rollAsk';
import { rollLabel } from '../engine/rollText';
import { setPeek } from '../store/rollPeek';
import useTableAsks from '../hooks/useTableAsks';
import usePlaced, { useHoldUpdate } from '../hooks/usePlaced';
import useTableTurn from '../hooks/useTableTurn';
import { castsFamiliar, summonCreaturesFor, summonOps, summonGroupView, summonRiders, summonVitalsEvent, dismissEvent, summonAttack, summonDamageTypes, summonConditionalEffects, summonTurnOf, featureSummons, familiarForms, familiarSpecialForms, isLightSummon, lightRulesOf, lightOps } from '../engine/playSummons';
import { resolveClassObj, resolveSubclassObj, resolveOptionalFeature } from '../engine/resolve';
import { optionEntries } from '../engine/optionTargets';
import { resolveSpellObj } from '../engine/spells';
import { playWho } from '../engine/spellReading';
import { itemWho } from '../engine/itemReading';
import { stateOf } from '../components/builder/inventoryDisplay';
import RollButton from '../components/play/RollButton';
import { CombatBar } from '../components/play/CombatControls';
import OrderHud from '../components/combat/OrderHud';
import OrderPanel, { PanelHead } from '../components/combat/OrderPanel';
import SpendPod from '../components/combat/SpendPod';
import { lastLine, soloRows, spendSlots } from '../components/combat/orderRows';
import TableOrder from '../components/session/TableOrder';
import BackButton from '../components/common/BackButton';
import ChatPanel, { ChatDrawer } from '../components/chat/ChatPanel';
import { PlayerScenery } from '../components/chat/Scenery';
import { guestLook } from '../components/session/tableLook';
import { useChatDoor } from '../store/chatStore';
import RevertFormButton from '../components/play/RevertFormButton';
import Icon from '../components/common/Icon';
import { alert, ask, confirm, problem } from '../components/common/dialog';
import { missingCreature, rollProblem } from '../problems';
import useTutorialStore, { maybeStartTutorial } from '../store/tutorialStore';
import { clearSpot } from '../components/common/clearSpot';
import { TUT } from '../tutorial/anchors';
import { ABILITY_FULL } from '../components/builder/labels';
import { rollOf, testBreakdown } from '../engine/playChecks';
import AbilityCards from '../components/play/AbilityCards';
import PlayTiles from '../components/play/PlayTiles';
import ProficienciesCard from '../components/builder/ProficienciesCard';
import StatusCard from '../components/play/StatusCard';
import { SKILL_LABEL } from '../components/builder/labels';
import SelectorPanel from '../selector/SelectorPanel';
import conditionEntity from '../selector/entities/condition';
import itemEntity from '../selector/entities/item';
import { ruleOpener } from '../components/common/ruleNamed';
import weaponEntity from '../selector/entities/weapon';
import spellEntity from '../selector/entities/spell';
import { showFeatureText } from '../components/play/featureText';
import effectSourceEntity from '../selector/entities/effectSource';
import { showDetailPopup } from '../components/common/detailPopup';
import useNoticeStore from '../store/noticeStore';
import { noteSeen } from '../store/rosterStore';
import { classSummary, totalLevel } from '../schema/character';
import useCharacterStore from '../store/characterStore';
import useSessionStore, { endReacting, sayInitiative, setAsk, setTodo, setAim } from '../store/sessionStore';
import useSettingsStore from '../store/settingsStore';
import D20Overlay from '../dice3d/D20Overlay';
import DiceTrayOverlay from '../dice3d/DiceTrayOverlay';
import sheetPage from './Builder.module.css';
import { calm } from '../motion';
import RestScene from '../components/play/RestScene';
import { classHue } from '../components/home/classHue';
import StoryTab from '../components/play/StoryTab';
import { portraitIcon } from '../components/common/portraitIcon';
import PortraitLife from '../components/common/PortraitLife';
import { flareOf } from '../components/common/flareOf';
import { StatTop } from '../components/common/StatCard';
import styles from './Play.module.css';
import Tag from '../components/common/Tag';
import useDialogStore from '../store/dialogStore';

const TABS = ['Actions', 'Features', 'Spells', 'Inventory', 'Story'];
const PLAY_TAB_TOUR = { Actions: 'play-tab-actions', Features: 'play-tab-features', Spells: 'play-tab-spells', Inventory: 'play-tab-inventory', Story: 'play-tab-story' };

// ATENÇÃO: o mesmo número do @media do .shell no Play.module.css.

const SLOT_LABEL = { action: 'Action', bonus: 'Bonus Action', reaction: 'Reaction' };

const TOAST_MS = 4000;

// ATENÇÃO: o dano destas cai no turno do alvo, sem gasto seu; mudar de alvo é o "Use".
const FREE_LIGHT_ROLLS = new Set(['transfix', "songal's elemental suffusion"]);

/** O aviso de um evento: a rodada nova já passa na tela (TurnSweep), e só avisa o que terminou com ela. */
const toastOf = (e) => (e.kind !== 'combat' || e.payload?.ended == null ? e : e.payload.ended.length ? { ...e, label: `${e.payload.ended.join(', ')} ended`, payload: {} } : null);

/** O número do aviso de um evento: o total rolado, o dano, a cura ou o temporário. */
const toastNumber = (e) => e.rolls?.total ?? e.payload?.taken ?? e.payload?.healed ?? e.payload?.to ?? e.payload?.round ?? e.payload?.left ?? null;

/** A escolha que o efeito curado de uma magia pede (botões até cinco opções, uma lista acima disso); resolve o valor ou null. */
/** A concentração do lançamento leva o nome dele: é por ele que o que foi dado sabe quando acaba. */
const tagged = (cast) => ({ ...cast, ops: cast.ops.map((o) => (o.op === 'concentration' && o.value ? { ...o, value: { ...o.value, castId: cast.id } } : o)) });

const askEffectChoice = async (title, ch, confirmLabel = 'Cast') => {
  if (ch.options.length <= 5) return ask({ title, message: ch.message, actions: [{ label: 'Cancel', value: null }, ...ch.options] });
  const r = await ask({
    title,
    message: ch.message,
    fields: [{ type: 'select', name: 'pick', label: ch.message.replace(/[?]$/, ''), default: ch.options[0]?.value, options: ch.options }],
    actions: [{ label: 'Cancel', value: null }, { label: confirmLabel, value: 'ok', tone: 'primary' }],
  });
  return r?.action === 'ok' ? r.values.pick : null;
};

/** As notas de um ataque: a da arma (Shadow Blade, Booming Blade) e a da Weapon Mastery, com os números. */
const attackNotes = (attack, catalog) => [attack?.note, masteryNote(attack, catalog), shieldNote(attack, catalog)].filter(Boolean).join('. ');

/** O que a rolagem de cada salvaguarda e perícia soma, ligado e fixo, além do número da ficha (a Aura of Protection). */
function shownTestExtra(state, catalog) {
  const saves = {};
  const skills = {};
  for (const a of catalog.checks?.abilities ?? []) saves[a.ability] = fixedRollBonus(state, catalog, rollOf(catalog, { type: 'save', id: a.ability }));
  for (const s of catalog.checks?.skills ?? []) skills[s.skill] = fixedRollBonus(state, catalog, rollOf(catalog, { type: 'skill', id: s.skill }));
  return { saves, skills };
}

/** O aviso da arma de duas mãos com o escudo na outra (o Animated Shield deixa as mãos livres; a Lance vale com escudo se montado). */
const shieldNote = (attack, catalog) => (attack?.hands === 'two' && catalog?.shield && !catalog.shield.handsFree ? `Two-Handed weapon: your ${catalog.shield.name} must be off to wield it` : '');

/** Fora de uma sessão, nenhum lugar. */
const MINE = { name: 'You', event: () => true, line: (l) => !!l.mine };
const NO_PLACES = [];

/** O evento com operações a mais na frente (o gasto da feature que deu o custo). */
const withOps = (event, ops = []) => (ops.length ? { ...event, ops: [...ops, ...event.ops] } : event);

/** As opções de classe escolhidas pelo personagem (invocações, manobras), resolvidas no compêndio. */
function chosenOptions(character, db) {
  return (character?.classes ?? []).flatMap((c) => optionEntries(c.choices).map((o) => o.entry))
    .flatMap((e) => (e.picks ?? []).map((p) => resolveOptionalFeature(db, p)))
    .filter(Boolean);
}

/** A tela do play mode, com o personagem garantido. */
// ATENÇÃO: as condições do XPHB que incluem Incapacitated (a regra do Wild Shape acaba com ela).
const INCAPACITATING = ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'];

export function PlayInner({ character, derived: sheet, sideSlot, levelSlot, lifeSlot, foldSlot, hudSlot, orderSlot, onBuild }) {
  const { db } = useData();
  const { play, derived, catalog, baseCatalog, bestiary, formBlock } = usePlaySheet({ character, db, derived: sheet });
  const acts = useTableActs(character.id);
  const campaign = useSessionStore((s) => (s.guest?.characterId === character.id && s.guest.status === 'on' ? s.guest.adventure : null));
  const wide = useMediaQuery(WIDE_QUERY);
  const phone = useMediaQuery(PHONE_QUERY);
  const summonsActive = (play.state?.summons?.length ?? 0) > 0;
  const beastDb = useMemo(() => ({ ...db, bestiary: { monster: bestiary.list } }), [db, bestiary.list]);
  const [formPick, setFormPick] = useState(null);
  const [learning, setLearning] = useState(null);
  const tabList = summonsActive ? [...TABS.slice(0, 3), 'Summons', ...TABS.slice(3)] : TABS;
  const tabs = tabList;
  const saveCharacter = useCharacterStore((s) => s.save);
  const saveIdentity = (patch) => {
    const now = useCharacterStore.getState().getById(character.id) ?? character;
    saveCharacter({ ...now, identity: { ...now.identity, ...patch } });
  };
  const [historyOpen, setHistoryOpen] = useState(false);
  const [tab, setTab] = usePlaced('play', 'Actions');
  const activeTab = tabs.includes(tab) ? tab : 'Actions';
  const [tabDir, setTabDir] = useState(null);
  const swipeRef = useRef(null);
  const tabIndex = tabs.indexOf(activeTab);
  /** Troca de aba lembrando a direção, para o painel novo entrar do lado certo. */
  const openTab = (next) => {
    if (!next || next === activeTab) return;
    setTabDir(directionOf(tabs.indexOf(activeTab), tabs.indexOf(next)));
    setTab(next);
  };
  useSwipeNav(swipeRef, {
    onPrev: () => openTab(tabs[tabIndex - 1]),
    onNext: () => openTab(tabs[tabIndex + 1]),
    canPrev: tabIndex > 0,
    canNext: tabIndex < tabs.length - 1,
  });
  const [toast, setToast] = useState(null);
  const [rest, setRest] = useState(null);
  /** A cena do descanso; resolve quando ela acaba (na hora, com a ficha quieta). */
  const restScene = (scene) => (calm() ? Promise.resolve() : new Promise((done) => setRest({ ...scene, done })));
  const dialogOpen = useDialogStore((s) => s.dialogs.length > 0);
  const noticed = useNoticeStore((s) => !!s.notice);
  /** Desfaz ou refaz e avisa se um item do inventário não pôde voltar. */
  const moveCursor = (fn, verb) => {
    const r = fn();
    if (r?.conflicts?.length) {
      alert({ title: `Could not ${verb} everything`, message: 'An item changed in Build mode since this action, so it was left as it is now.' });
    }
    return r?.event;
  };
  const undo = () => acts.untell(moveCursor(play.undo, 'undo'));
  const redo = () => acts.tell(moveCursor(play.redo, 'redo'));
  const desk = useRollDesk({ undo, redo, steps: (event) => event.kind === 'damageRoll' && attacksLeft(event) > 0, tell: (event) => setToast(toastOf(event)) });
  const { rollShow, closeRoll } = desk;
  const trackAmmo = useSettingsStore((s) => s.trackAmmo);
  const physicalDice = useSettingsStore((s) => s.physicalDice);
  const [picker, setPicker] = useState(null);


  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  const state = play.state ?? emptyPlayState();
  const inCombat = !!state.combat;
  useHoldUpdate(inCombat);

  useEffect(() => {
    const t = setTimeout(() => maybeStartTutorial('play-start'), 300);
    return () => clearTimeout(t);
  }, []);

  const tourOpen = useTutorialStore((s) => !!s.tourId);
  const hasSpells = (catalog.spells ?? []).some((o) => o.spells.length);
  useEffect(() => {
    const id = PLAY_TAB_TOUR[activeTab];
    if (!id || tourOpen || (activeTab === 'Spells' && !hasSpells)) return undefined;
    const t = setTimeout(() => maybeStartTutorial(id), 400);
    return () => clearTimeout(t);
  }, [activeTab, tourOpen, hasSpells]);

  const onSummonsTab = activeTab === 'Summons' && !bestiary.loading;
  useEffect(() => {
    if (!onSummonsTab) return undefined;
    const t = setTimeout(() => maybeStartTutorial('play-summons'), 300);
    return () => clearTimeout(t);
  }, [onSummonsTab]);

  const formOn = !!state.form;
  useEffect(() => {
    if (!formOn) return undefined;
    const t = setTimeout(() => maybeStartTutorial('play-form'), 300);
    return () => clearTimeout(t);
  }, [formOn]);
  const hp = vitalsOf(state, catalog);
  const level = totalLevel(character);
  const { current: hpNow, max: hpMax } = hp;
  useEffect(() => noteSeen(character.id, { hp: hpNow, max: hpMax, level }), [character.id, hpNow, hpMax, level]);
  const surprised = useSessionStore((s) => !!s.guest?.table?.surprised);
  const called = useSessionStore((s) => s.guest?.characterId === character.id && (!!s.guest.table?.call || s.guest.table?.ready != null || (s.guest.status === 'on' && !!s.guest.table && s.guest.table.fight == null)));
  const todo = useSessionStore((s) => (s.guest?.characterId === character.id ? s.guest.todo : null));
  const session = useTableTurn(character.id);
  const chatOf = { side: 'guest', owner: character.id };
  const openLog = () => setHistoryOpen(true);
  useChatDoor(wide ? null : character.id, openLog);
  const guest = useSessionStore((s) => (s.guest?.characterId === character.id ? s.guest : null));
  const table = useSessionStore((s) => (s.guest?.characterId === character.id && s.guest.table?.fight ? s.guest.table : null));
  const fightNow = (!!table || inCombat) && !!(phone ? hudSlot : orderSlot);
  const [inFight, setInFight] = useState(false);
  const fight = fightNow && (inFight || !rollShow);
  if (fight !== inFight) setInFight(fight);
  useEffect(() => {
    if (!inCombat || !fight) return undefined;
    const t = setTimeout(() => maybeStartTutorial('play-combat'), 300);
    return () => clearTimeout(t);
  }, [inCombat, fight]);
  const clock = table ? clockOf(table) : soloClock(state.combat);
  const places = useSessionStore((s) => (s.guest?.characterId === character.id ? s.guest.table?.places : null)) ?? NO_PLACES;
  const senses = effectiveSenses(derived.senses, state);
  const hitDice = hitDiceLeft(catalog, state);

  /** Pergunta no diálogo (ou não: o atalho, "Roll at once"), rola, grava o evento e mostra o resultado; `after` recebe o evento gravado, e `told` é a que o mestre já recebeu (não se ajusta). */
  const roll = async (build, { aim: aimKind = null, after = null, told = false, edges = null, also = null, ...dialog }, quick, plain = [], cost = null) => {
    const aim = acts.aimOf(aimKind);
    const effects = edges ? [...plain, ...edges(aim?.targets)] : plain;
    const options = await desk.choose({ dialog, effects, aim, quick });
    if (!options) return;
    const write = async (chosen) => {
      let event;
      try {
        event = build(chosen);
      } catch (e) {
        await problem(rollProblem(e));
        return null;
      }
      const riders = riderSpendOps(chosen.applied, catalog);
      if (riders.ops.length) event = { ...event, ops: [...event.ops, ...riders.ops], payload: { ...event.payload, spent: riders.lines } };
      const aimed = aim ? acts.aimed(event, aim, chosen.at ?? aim.picked) : event;
      const done = record(also ? also(aimed) : aimed, cost, { still: chosen.tape.replay && !chosen.tape.fresh });
      if (!told) desk.keep(done, { dialog, effects, aim, options: chosen, again: write });
      after?.(done);
      return done;
    };
    return (await write(options)) ? options.applied : undefined;
  };

  /** Grava o evento (com o custo do turno, em combate) e mostra o resultado ou o aviso. */
  const record = (plain, cost = null, opts = {}) => {
    const event = letdown({ state, event: reveal(state, plain), clock, you: acts.you });
    const op = cost ? economyOp(state, cost) : null;
    const { reacting } = useSessionStore.getState().guest ?? {};
    const answers = event.kind === 'cast' && reacting?.cast ? { ...event, payload: { ...event.payload, counter: reacting.id } } : event;
    const final = acts.mark(op ? { ...answers, ops: [...answers.ops, op] } : answers, cost);
    setToast(final.rolls ? null : toastOf(final));
    if (final.rolls) desk.show(final, opts);
    else desk.hush();
    const conflicts = play.record(final);
    acts.tell(final);
    endReacting(final.label);
    if (conflicts?.length) alert({ title: 'Not applied to the character', message: 'The character does not have that much, so the item or coins were left as they are.' });
    return final;
  };

  /** O Heal do card de HP: curar, temporário ou máximo. */
  const openHeal = async () => {
    const r = await askHeal({ vitals: hp });
    if (!r) return;
    if (r.kind === 'temp') record(tempHpEvent({ state, catalog, amount: r.amount, replace: r.replace }));
    else if (r.kind === 'max') record(maxHpEvent({ state, catalog, amount: r.amount }));
    else record(healEvent({ state, catalog, amount: r.amount }));
  };

  /** O Hurt do card de HP; com concentração, o dano já pede o save de CON. */
  const openHurt = async () => {
    const evasion = (catalog.features ?? []).some((f) => f === 'evasion' || f === 'leading evasion') && !conditionList(state).ids.includes('incapacitated');
    const r = await askHurt({ vitals: hp, defenses: effectiveDefenses(catalog, state), evasion, cutNext: (n) => nextCuts(state, n) });
    if (!r) return;
    const event = hurtEvent({ state, catalog, amount: r.amount, type: r.type, affectMax: r.affectMax, save: r.save, evasion: r.evasion });
    const lands = r.fell && event.payload.taken > 0 ? conditionEvent({ state, id: 'prone', level: 1 }).ops : [];
    record({ ...withOps(event, lands), ...(r.fell ? { label: `Fell ${r.fell} ft` } : {}) });
    if (event.payload.concentrationDc) rollConcentration(event.payload.concentrationDc);
  };

  /** O Hit dice do card de HP: gastar (rolando) ou devolver. */
  const openHitDice = async () => {
    const r = await askHitDice({ dice: hitDice, vitals: hp });
    if (r) record(hitDiceEvent({ state, catalog, count: r.count }));
  };

  /** Os PV: um número num toque, ou um dos painéis. */
  const openHp = async ({ top = false } = {}) => {
    const left = hitDice.reduce((n, d) => n + d.left, 0);
    const max = hitDice.reduce((n, d) => n + d.max, 0);
    const r = await askHp({ vitals: hp, defenses: effectiveDefenses(catalog, state), dice: max ? `${left}/${max}` : null, status: medals.map((m) => m.label), ac: effectiveAc(catalog, state), top });
    if (r?.open === 'top') return pageTop();
    if (r?.open) return { hurt: openHurt, heal: openHeal, hitDice: openHitDice }[r.open]();
    if (r?.kind === 'heal') record(healEvent({ state, catalog, amount: r.amount }));
    if (r?.kind !== 'hurt') return;
    const event = hurtEvent({ state, catalog, amount: r.amount });
    record(event);
    if (event.payload.concentrationDc) rollConcentration(event.payload.concentrationDc);
  };

  const rollDeathSave = (quick) =>
    roll(
      (options) => deathSaveEvent({ state, catalog, options }),
      { title: 'Death saving throw', kind: 'd20', parts: [], rollData: catalog.rollData, note: '10 or higher succeeds. A 1 counts twice; a 20 brings you back with 1 HP.' },
      quick,
      rollEffects(state, catalog, { kind: 'deathSave' }),
    );

  const rollConcentration = (dc, quick = false) =>
    roll(
      (options) => concentrationCheckEvent({ state, catalog, dc, options }),
      {
        title: 'Concentration save',
        kind: 'd20',
        parts: [{ label: 'Constitution save', formula: checks.concentration.bonus }],
        rollData: catalog.rollData,
        note: `DC ${dc} to keep concentrating${state.concentration?.name ? ` on ${state.concentration.name}` : ''}`,
      },
      quick,
      rollEffects(state, catalog, { kind: 'concentration' }),
    );

  /** O save de concentração pedido pela tela: pergunta a CD (10 por padrão). */
  const askConcentrationSave = async () => {
    const r = await ask({
      title: 'Concentration save',
      message: 'The DC is 10 or half the damage you took, whichever is higher (up to 30).',
      fields: [{ type: 'text', name: 'dc', label: 'DC', default: '10' }],
      actions: [{ label: 'Cancel', value: false }, { label: 'Roll', value: true, tone: 'primary' }],
    });
    const dc = Number.parseInt(r?.values?.dc, 10);
    if (r?.action && Number.isFinite(dc)) rollConcentration(dc);
  };

  /** Começa a concentração no que o jogador digitar. */
  const startConcentration = async () => {
    const r = await ask({
      title: 'Concentrate',
      message: state.concentration ? `Starting a new one ends ${state.concentration.name}.` : 'What are you concentrating on?',
      fields: [{ type: 'text', name: 'name', label: 'Spell or effect', placeholder: 'e.g. Bless' }],
      actions: [{ label: 'Cancel', value: false }, { label: 'Start', value: true, tone: 'primary' }],
    });
    const name = String(r?.values?.name ?? '').trim();
    if (r?.action && name) record(concentrationEvent({ state, name }));
  };

  const endConcentration = () => record(concentrationEvent({ state }));

  const addCondition = () => setPicker('condition');

  /** A condição escolhida no painel seletor; a concentração pergunta no quê. */
  const pickCondition = async (raw) => {
    setPicker(null);
    if (raw.name === 'Concentration') {
      startConcentration();
      return;
    }
    const id = conditionId(raw.name);
    if (state.conditions?.[id]) return;
    const by = table?.rows.find((r) => r.key === table.turn && r.key !== acts.you);
    const time = await askUntil({ name: raw.name, target: { key: acts.you, name: 'You' }, source: by ? { key: by.key, name: by.name } : null, clock, you: acts.you });
    if (time) record(conditionEvent({ state, id, level: 1, until: time.until }));
  };

  /** A regra de uma condição, status ou doença, no popup do app. */
  const conditionInfo = (id) => {
    const raw = conditionEntity.list(db).find((c) => conditionId(c.name) === id);
    if (raw) showDetailPopup({ entity: conditionEntity, raw, db });
  };

  const setCondition = (id, level) => record(conditionEvent({ state, id, level }));

  /** Apaga o próprio fogo: a ação, e Prone. */
  const putOut = () => record({ ...withOps(conditionEvent({ state, id: 'burning', level: 0 }), state.conditions?.prone ? [] : conditionEvent({ state, id: 'prone', level: 1 }).ops), label: 'Puts out the fire: Prone' }, state.combat ? 'action' : null);
  /** O fogo no começo da vez. */
  const burn = () => {
    const event = hurtEvent({ state, catalog, amount: burnRoll(), type: 'fire' });
    record({ ...event, label: 'Burning' });
    if (event.payload.concentrationDc) rollConcentration(event.payload.concentrationDc);
  };

  const addEffect = () => setPicker('effect');

  /** Liga um efeito próprio (o do mestre), já preenchido quando vem de um causador. */
  const addCustomEffect = async (initial = {}) => {
    const base = acts.giveTo({ limit: 20, single: false, self: true });
    const r = await askModifier({ rollData: catalog.rollData, inCombat: !!state.combat, aim: base && { ...base, picked: [acts.you] }, ...initial });
    if (!r) return;
    const { at = [acts.you], ...modifier } = r;
    const others = at.filter((k) => k !== acts.you);
    const event = modifierEvent({ modifier: withRounds(modifier, state, modifier.rounds) });
    const sent = others.length ? acts.give(event, { label: modifier.label, asks: [{ what: 'effect', modifier }] }, others) : event;
    record(at.includes(acts.you) ? sent : { ...sent, ops: [] });
  };

  /** O causador escolhido no Add effect: o efeito curado entra sozinho, o resto vai ao efeito próprio. */
  const pickEffectSource = async (source) => {
    setPicker(null);
    const rounds = source.kind === 'entity' ? roundsOf(source.raw?.duration) : null;
    const ch = source.categoryLabel === 'Spell' ? spellEffectChoice({ name: source.name }) : null;
    const choice = ch ? await askEffectChoice(source.name, ch, 'Add') : null;
    if (ch && !choice) return;
    const curated = source.categoryLabel === 'Spell' ? sourceModifier(source.name, { choice }) : null;
    if (curated) record(modifierEvent({ modifier: withRounds(curated, state, rounds) }));
    else addCustomEffect({ initialLabel: source.name, initialRounds: rounds });
  };

  const removeEffect = (id) => record(removeModifierEvent({ state, id }));

  /** O "New target" do Hex e do Hunter's Mark: com a mesa, pergunta em quem; gasta a bonus action. */
  const moveMark = async (m) => {
    const aim = acts.aimOf('one');
    const others = (aim?.targets ?? []).filter((t) => t.key !== m.mark?.key);
    const key = others.length ? await askEffectChoice(m.label, { message: 'Who is the new target?', options: others.map((t) => ({ label: t.name, value: t.key })) }, 'Move it') : null;
    if (others.length && !key) return;
    const to = others.find((t) => t.key === key);
    const event = moveMarkEvent({ state, id: m.id, mark: to ? { key: to.key, name: to.name } : null });
    if (event) record(to ? acts.aimed(event, aim, [key]) : event, m.moves);
  };

  /** O descanso curto: pergunta se está com 0 HP, rola os dados de vida no painel. */
  const shortRest = async () => {
    if (hp.current === 0) {
      const go = await confirm({ title: 'Short rest at 0 HP?', message: 'The rules need at least 1 hit point to start a Short Rest.', confirmLabel: 'Rest anyway' });
      if (!go) return;
    }
    const r = await askShortRest({ catalog, state });
    if (!r) return;
    await restScene({ kind: 'short', dice: r.spends.length });
    record(shortRestEvent({ state, catalog, spends: r.spends }));
  };

  /** O Pact of the Blade: vincular uma arma que carrega, invocar uma, ou desfazer o vínculo (ação bônus). */
  const bondPactWeapon = async () => {
    const { carried } = pactChoices(db, baseCatalog);
    const v = await ask({
      title: 'Pact of the Blade',
      message: `${state.pactWeapon ? `Your pact weapon: ${state.pactWeapon.name}. ` : ''}Bond with a magic weapon you carry or conjure a weapon (Bonus Action). The conjured weapon goes to your inventory.`,
      actions: [
        ...carried.map((c, i) => ({ label: `Bond: ${c.name}`, value: `b${i}` })),
        { label: 'Conjure a weapon', value: 'conjure', tone: 'primary' },
        ...(state.pactWeapon ? [{ label: 'End the bond', value: 'end', tone: 'danger' }] : []),
        { label: 'Cancel', value: null },
      ],
    });
    if (v == null || v === false) return;
    if (v === 'conjure') {
      setPicker('pact');
      return;
    }
    const choice = v === 'end' ? null : carried[Number(String(v).slice(1))];
    if (v !== 'end' && !choice) return;
    record(pactEvent({ choice, state, character }), v === 'end' ? null : 'bonus');
  };

  /** Replicate Magic Item: um ou dois itens de planos diferentes, no inventário; o mais antigo some além do máximo. */
  const replicateItems = async () => {
    const info = catalog.replicate;
    if (!info) return;
    const options = info.plans.map((p) => ({ label: p.split('|')[0], value: p }));
    const made = (character.inventory ?? []).filter((e) => e.replicated).map((e) => e.customName ?? e.itemId);
    const r = await ask({
      title: 'Replicate Magic Item',
      message: `At the end of a Long Rest, create one or two magic items from different plans you know. You can have up to ${info.max} at once; over that, the oldest vanishes.${made.length ? ` Now: ${made.join(', ')}.` : ''}`,
      fields: [
        { type: 'select', name: 'a', label: 'First item', default: options[0]?.value, options },
        { type: 'select', name: 'b', label: 'Second item', default: '', options: [{ label: 'None', value: '' }, ...options] },
      ],
      actions: [{ label: 'Cancel', value: null }, { label: 'Create', value: 'ok', tone: 'primary' }],
    });
    if (r?.action !== 'ok') return;
    const picks = [r.values.a, r.values.b].filter(Boolean);
    if (picks.length === 2 && picks[0] === picks[1]) {
      await alert({ title: 'Replicate Magic Item', message: 'The two items must come from different plans.' });
      return;
    }
    const attuned = (character.inventory ?? []).filter((e) => e.attuned).length;
    record(replicateEvent({ character, picks, max: info.max, attuneRoom: Math.max(0, (derived.attunementMax ?? 3) - attuned), db }));
  };

  /** A arma escolhida no painel para invocar como arma de pacto. */
  const conjurePactWeapon = (raw) => {
    setPicker(null);
    const choice = pactChoices(db, baseCatalog).conjure.find((c) => c.name === raw.name);
    if (choice) record(pactEvent({ choice, state, character }), 'bonus');
  };

  /** Uma feature de arma sem activity (Blessing of the Forge, Hex Warrior): escolhe a arma e grava o estado. */
  const useWeaponFeature = async (feature, spend = null) => {
    const rule = weaponRuleOf(feature.name);
    if (spend && leftOf(catalog, state, spend) < 1 && !(await confirm({ title: feature.name, message: 'None left. Use anyway?', confirmLabel: 'Use anyway' }))) return;
    const ops = rule ? await weaponStateOps(rule) : null;
    if (!ops) return;
    const target = ops.find((o) => o.add)?.add;
    const ev = featureLogEvent({ catalog, state, feature, spend, amount: spend ? 1 : 0, option: target?.weapon ? (target.notes?.[0] ?? '').replace(`${rule.name}: `, '') || null : target?.ac ? 'Armor (+1 AC)' : null });
    record({ ...ev, ops: [...ev.ops, ...ops] });
  };

  /** A descrição da fonte de um evento do histórico: a magia lançada ou a feature usada. */
  const historySource = (event) => {
    const p = event.payload ?? {};
    const key = p.spellKey ?? String(p.attackKey ?? '').replace(/#.*$/, '');
    const origin = key ? catalog.spells.find((o) => o.spells.some((s) => s.key === key)) : null;
    const spell = origin?.spells.find((s) => s.key === key) ?? null;
    const raw = spell ? resolveSpellObj(db, spell.name, spell.source) : null;
    if (raw) return { raw, who: playWho(origin, derived, derived.level) };
    const name = p.feature ?? catalog.actions.find((a) => a.key === p.actionKey)?.name ?? null;
    const feature = name ? (catalog.featureList ?? []).find((f) => f.name === name) : null;
    return feature ? { feature } : null;
  };

  /** Uma regra do glossário pelo nome (a do XPHB primeiro), ou null. */
  /** O que o card de um evento abre: a coisa da ficha, ou a regra do que aconteceu. */
  const historyPreview = (event) => {
    const src = historySource(event);
    if (src?.raw) return () => showDetailPopup({ entity: spellEntity, raw: src.raw, db, who: src.who, level: p.level ?? null });
    if (src?.feature) return () => showFeatureText(src.feature);
    const p = event.payload ?? {};
    const inventory = derived.inventory ?? [];
    const attack = p.attackKey ? catalog.attacks.find((a) => a.key === String(p.attackKey).replace(/#.*$/, '')) : null;
    const itemUid = p.uid ?? attack?.uid ?? (event.ops ?? []).find((o) => o.op === 'inventory')?.uid ?? null;
    const item = itemUid ? inventory.find((e) => e.uid === itemUid) : null;
    if (item?.raw) return () => showDetailPopup({ entity: itemEntity, raw: item.raw, db, who: itemWho({ character, derived, raw: item.raw, uid: item.uid }), status: stateOf(item) });
    if (event.kind === 'condition' && p.id) {
      const raw = conditionEntity.list(db).find((c) => conditionId(c.name) === p.id);
      if (raw) return () => showDetailPopup({ entity: conditionEntity, raw, db });
    }
    if (p.form) {
      return async () => {
        const all = await bestiary.load();
        const creature = all.find((c) => c.name === p.form);
        if (creature) showDetailPopup({ entity: creatureEntity, raw: creature, db });
        else alert({ title: event.label, message: missingCreature(all) });
      };
    }
    const added = event.kind === 'modifier' ? (event.ops ?? []).find((o) => o.op === 'modifier' && o.add)?.add : null;
    const fromSpell = added ? catalog.spells.flatMap((o) => o.spells).find((x) => x.name === added.label) : null;
    const spellRaw = fromSpell ? resolveSpellObj(db, fromSpell.name, fromSpell.source) : null;
    if (spellRaw) return () => showDetailPopup({ entity: spellEntity, raw: spellRaw, db });
    const test = p.test ?? {};
    const names = {
      shortRest: ['Short Rest'], longRest: ['Long Rest'], hitDice: ['Hit Point Dice', 'Hit Dice'], deathSave: ['Death Saving Throw', 'Death Saving Throws'],
      damage: ['Damage', 'Hit Points'], heal: ['Healing', 'Hit Points'], tempHp: ['Temporary Hit Points'], maxHp: ['Hit Point Maximum', 'Hit Points'],
      concentration: ['Concentration'], concentrationCheck: ['Concentration'], currency: ['Coins', 'Currency'],
      damageRoll: ['Damage Rolls', 'Damage Roll'], healRoll: ['Healing'],
      check: test.type === 'save' ? ['Saving Throw'] : test.type === 'initiative' ? ['Initiative'] : test.type === 'skill' ? [SKILL_LABEL[test.id], 'Ability Check'] : ['Ability Check'],
      combat: p.rule ? [p.rule, 'Speed'] : p.dash ? ['Dash'] : p.readied != null ? ['Ready'] : p.moved != null || p.left != null ? ['Speed', 'Movement'] : ['Combat', 'Initiative'],
      attack: attack?.kind === 'unarmed' ? ['Unarmed Strike', 'Attack Roll'] : ['Attack Roll', 'Attack'],
    }[event.kind] ?? [];
    const openRule = ruleOpener(db, ...names.filter(Boolean));
    if (openRule) return openRule;
    const lines = [...(added?.notes ?? []), ...(p.lines ?? []), 'Nothing on the character sheet goes with this entry; undo or redo it from the top of the history.'];
    return () => alert({ title: event.label, message: <div style={{ textAlign: 'left' }}>{lines.map((l) => <p key={l}>{l}</p>)}</div> });
  };

  const canReadHistory = () => true;

  const readFromHistory = (event) => historyPreview(event)();

  /** O Arcane Apotheosis: pagar o Metamagic ou usá-lo de graça; null cancela. */
  const askApotheosis = (title) => ask({
    title,
    message: 'Arcane Apotheosis: while Innate Sorcery is active, one Metamagic option on each of your turns costs no Sorcery Points.',
    actions: [{ label: 'Pay', value: 'pay' }, { label: 'Free', value: 'free', tone: 'primary' }],
  });

  /** Quem levou o golpe, quando a feature vem dele (Stunning Strike). */
  const struckBy = (name, aim) => {
    const rides = aim && ridesHit((catalog.featureList ?? []).find((f) => f.name === name)?.entries);
    return rides ? struckLast(play.doc).filter((k) => aim.targets.some((t) => t.key === k)) : [];
  };

  /** Usa uma feature: pergunta o que ela precisa, avisa o que falta, grava. */
  const applyFeature = async (action, activity, extra = {}) => {
    const weaponRule = !extra.free && !extra.only ? weaponRuleOf(action.name) : null;
    const weaponOps = weaponRule ? await weaponStateOps(weaponRule) : [];
    if (!weaponOps) return;
    const only = extra.only ?? (activity.attack && (activity.heal || (activity.damage ?? []).length) ? 'attack' : null);
    const needs = activity.scalable || activity.heal || activity.attack || (activity.damage ?? []).length > 0
      || (activity.consumes ?? []).some((c) => c.spellSlot != null);
    let options = {};
    const reach = acts.aimOf(activity.attack ? 'one' : activity.heal ? 'heal' : activity.save || (activity.damage ?? []).length ? 'many' : null);
    const struck = activity.save ? extra.at ?? struckBy(action.name, reach) : [];
    const aim = struck.length ? { ...reach, picked: struck } : reach;
    const asks = needs || !!(aim && activity.save);
    const gift = giftOfFeature(action.name, catalog);
    const giftAim = gift && acts.giveTo(gift);
    const who = giftAim ? await askWho({ title: action.name, aim: giftAim }) : null;
    if (giftAim && !who) return;
    if (extra.at && !needs) options = { at: extra.at };
    else if (asks) {
      options = await askUse({ title: activityLabel(action, activity), catalog, state, action, activity, only, aim });
      if (!options) return;
    }
    let noCost = false;
    if (apotheosisApplies(catalog, { action })) {
      const v = await askApotheosis(action.name);
      if (!v) return;
      noCost = v === 'free';
    }
    const short = noCost ? [] : resolveCosts(catalog, state, activity, options).filter((c) => c.amount > 0 && leftOf(catalog, state, c.key) < c.amount);
    if (short.length && !(await confirm({ title: 'Not enough left', message: 'There is not enough left to pay for this. Use it anyway?', confirmLabel: 'Use anyway' }))) return;
    let event;
    try {
      const applied = activity.attack ? applyEffects(rollEffects(state, catalog, { kind: 'attack', attackAbility: activity.attack.ability })) : undefined;
      event = activityEvent({ catalog, state, action, activity, options: { ...options, applied, only, noCost, free: !!extra.free, critical: options.critical || !!extra.critical } });
      if (weaponOps.length) event = { ...event, ops: [...event.ops, ...weaponOps] };
      const more = extraActionOp(state, (catalog.featureList ?? []).find((f) => f.name === action.name)?.entries);
      if (more) event = { ...event, ops: [...event.ops, more] };
    } catch (e) {
      await problem(rollProblem(e, 'Nothing was used'));
      return;
    }
    if (who) event = acts.give(event, { label: action.name, asks: gift.asksOf({}) }, who.at);
    record(aim && asks ? acts.aimed(event, aim, options.at ?? []) : event, extra.free ? null : costOfActivation(activity.activation?.type));
    if (castsFamiliar(action.name)) await summonFromFeature(action);
  };

  /** O "Roll damage" do cartão de uma feature que rolou só o ataque: sem gastar de novo. */
  /** Muda à mão o resultado de uma rolagem do histórico, e tudo o que dependia dele; a mesa recebe o número novo. */
  const changeRoll = async (event) => {
    const { asked, called: wasCalled, act } = event.payload ?? {};
    const note = asked?.what === 'save' ? 'What this save did to your sheet is worked out again.' : act || asked || wasCalled ? 'The DM gets the new number.' : '';
    const change = await askRollChange({ event, note });
    const done = change && play.edit(event.id, (was, before) => {
      const next = editedRoll({ event: was, change, before, ctx: { catalog } });
      return next === was ? was : acts.remark(next);
    });
    if (!done) return;
    acts.retell(done.event, done.was);
    const { total } = done.event.rolls;
    if (wasCalled) sayInitiative(character.id, total, true);
    if (asked) refulfil({ ask: asked, characterId: character.id, catalog, record: play.record, total });
    desk.show(done.event, { still: true });
  };

  /** Rola de novo um teste ou ataque do histórico, pela regra que o jogador escolher. */
  const rerollFromHistory = async (event) => {
    const options = rerollOptions(event, catalog, state);
    if (!options.length) return;
    let option = options[0];
    if (options.length > 1) {
      const id = await ask({
        title: `Reroll ${event.label}`,
        message: 'Which rule lets you roll it again, or raise it?',
        actions: options.map((o) => ({ label: `${o.label}${o.spendKey ? ` (1 ${(catalog.resources ?? []).find((r) => r.key === o.spendKey)?.name ?? ''}${o.left < 1 ? ', none left' : ''})` : ''}`, value: o.id })),
      });
      option = options.find((o) => o.id === id);
      if (!option) return;
    }
    if (option.spendKey && option.left < 1 && !(await confirm({ title: 'Nothing left', message: `${option.label} has nothing left to spend. Reroll anyway?`, confirmLabel: 'Reroll anyway' }))) return;
    record(rerollEvent({ event, catalog, option }));
  };

  /** Rola de novo alguns dados de um dano ou de uma cura do histórico, pela regra escolhida. */
  const rerollDiceFromHistory = async (event) => {
    const options = rerollDiceOptions(event, catalog, state);
    if (!options.length) return;
    let option = options[0];
    if (options.length > 1) {
      const id = await ask({
        title: `Reroll dice: ${event.label}`,
        message: 'Which rule lets you roll some of these dice again?',
        actions: options.map((o) => ({ label: `${o.label}${o.spendKey ? ` (1 ${(catalog.resources ?? []).find((r) => r.key === o.spendKey)?.name ?? ''}${o.left < 1 ? ', none left' : ''})` : ''}`, value: o.id })),
      });
      option = options.find((o) => o.id === id);
      if (!option) return;
    }
    if (option.spendKey && option.left < 1 && !(await confirm({ title: 'Nothing left', message: `${option.label} has nothing left to spend. Reroll anyway?`, confirmLabel: 'Reroll anyway' }))) return;
    const picks = await askRerollDice({ title: option.label, dice: rerollableDice(event), max: option.max, ones: option.ones, note: option.note });
    if (picks?.length) record(rerollDiceEvent({ event, catalog, option, picks }));
  };

  const featureEffectFromHistory = (event) => {
    const action = catalog.actions.find((a) => a.key === event.payload?.actionKey);
    const activity = action?.activities.find((x) => x.id === event.payload?.activityId);
    if (!activity) {
      alert({ title: 'Feature not found', message: 'This feature is no longer on the character.' });
      return;
    }
    applyFeature(action, activity, { only: 'effect', free: true, critical: !!event.payload?.attack?.critical });
  };

  /** As recuperações especiais: Arcane Recovery, Natural Recovery, Font of Magic. */
  const special = async (action, rule) => {
    if (rule.kind === 'fontOfMagic') {
      const r = await askFontOfMagic({ catalog, state, rule });
      if (r) record(fontOfMagicEvent({ catalog, state, action, mode: r.mode, level: r.level }));
      return;
    }
    if (slotRecoveryShort(catalog, state, action).length && !(await confirm({ title: 'Not enough left', message: 'There is not enough left to pay for this. Use it anyway?', confirmLabel: 'Use anyway' }))) return;
    const r = await askSlotRecovery({ title: action.name, catalog, state, rule });
    if (r) record(slotRecoveryEvent({ catalog, state, action, picks: r.picks }));
  };

  /** Leva uma feature ao histórico com o custo do turno; `spend` gasta um do pool. */
  const logFeature = async (feature, spend = null, on = null) => {
    const costs = featureCosts(feature, catalog.actions.find((a) => a.key === feature.actionKey));
    let cost = costs.length === 1 ? costs[0] : null;
    if (costs.length > 1 && state.combat) {
      const v = await ask({
        title: feature.name,
        message: 'Which part of your turn does it take?',
        actions: [...costs.map((c) => ({ label: SLOT_LABEL[c], value: c })), { label: 'None', value: 'none' }],
      });
      if (v == null) return;
      cost = v === 'none' ? null : v;
    }
    let use = featureUseOf(feature, catalog);
    let optionLabel = null;
    if (use?.options?.length > 1) {
      const pick = await ask({
        title: feature.name,
        message: 'Which option?',
        actions: use.options.map((label, i) => ({ label, value: String(i), tone: i === 0 ? 'primary' : undefined })),
      });
      if (pick == null || pick === false) return;
      use = featureUseOf(feature, catalog, null, Number(pick));
      optionLabel = use?.options?.[Number(pick)] ?? null;
    }
    if (use?.amount && typeof use.amount === 'object') {
      const r = await ask({
        title: feature.name,
        message: `How many points of ${(catalog.resources ?? []).find((x) => x.key === use.spend)?.name ?? 'the resource'} do you spend (${use.amount.min} to ${use.amount.max})?`,
        fields: [{ type: 'select', name: 'n', label: 'Points', default: String(use.amount.min), options: Array.from({ length: use.amount.max - use.amount.min + 1 }, (_, i) => ({ label: String(use.amount.min + i), value: String(use.amount.min + i) })) }],
        actions: [{ label: 'Cancel', value: false }, { label: 'Use', value: true, tone: 'primary' }],
      });
      if (!r?.action) return;
      use = featureUseOf(feature, catalog, Math.floor(Number(r.values?.n) || 0));
    }
    const curated = use?.modifier ? null : featureModifier({ key: feature.actionKey }, catalog);
    const modifier = use?.modifier ? makeModifier(use.modifier) : curated;
    const pay = spend ?? use?.spend ?? null;
    const amount = spend ? 1 : use?.spent ?? 1;
    if (pay && amount > 0 && leftOf(catalog, state, pay) < amount && !(await confirm({ title: 'Not enough left', message: 'There is not enough left to pay for this. Use it anyway?', confirmLabel: 'Use anyway' }))) return;
    const aim = use?.save ? acts.aimOf('many') : null;
    const struck = on ?? struckBy(feature.name, aim);
    const at = !aim ? null : struck.length ? struck : (await askWho({ title: feature.name, aim, confirmLabel: 'Use' }))?.at;
    if (aim && !at) return;
    const aimed = (event) => (aim ? acts.aimed(event, aim, at) : event);
    record(aimed(featureLogEvent({ catalog, state, feature, cost, spend: pay, amount, modifier, save: use?.save ?? null, roll: use?.roll ?? null, apply: use?.apply ?? null, restore: use?.restore ?? null, restoreUpTo: use?.restoreUpTo ?? null, option: optionLabel, lockout: use?.lockout ?? null })), cost);
  };

  /** O ajuste à mão de um recurso (o mestre tira, dá ou muda o máximo): o painel e o evento. */
  const adjustByHand = async (resource) => {
    const full = (catalog.resources ?? []).find((x) => x.key === resource.key) ?? resource;
    const max = full.max ?? 0;
    const r = await askResource({ title: resource.label ?? resource.name, left: remainingOf(state, resource.key, max), max, sheetMax: full.sheetMax ?? max, shape: resource.kind === 'slot' || resource.kind === 'pact' ? 'gem' : undefined });
    if (r) record(setResourceEvent({ catalog, key: resource.key, left: r.left, max: r.max, state }));
  };

  /** Lança uma magia: escolhe a forma, grava e abre a rolagem dela. */
  /** Escolhe a arma de uma magia ou feature de arma (botões, só as que a regra aceita); null cancela. */
  const pickWeapon = async (title, list) => {
    if (!list.length) {
      await alert({ title, message: 'No weapon you carry fits this. Check the weapon in your inventory (equipped, and nonmagical when the text asks).' });
      return null;
    }
    if (list.length === 1) return list[0];
    const key = await ask({ title, message: 'Which weapon?', actions: [...list.map((a) => ({ label: a.name, value: a.key })), { label: 'Cancel', value: null }] });
    return list.find((a) => a.key === key) ?? null;
  };

  /** As operações do estado de arma de uma regra: tira o anterior da mesma fonte e põe o novo. */
  const weaponStateOps = async (rule, { slot = 0, abilityKey = null, concentration = null, origin = null } = {}) => {
    let attack = null;
    if (rule.armorOption) {
      const which = await ask({ title: rule.name, message: 'A weapon or a suit of armor?', actions: [{ label: 'Weapon', value: 'weapon', tone: 'primary' }, { label: 'Armor', value: 'armor' }, { label: 'Cancel', value: null }] });
      if (!which) return null;
      if (which === 'armor') {
        const old = (state.modifiers ?? []).filter((m) => m.label === rule.name).map((m) => ({ op: 'modifier', remove: m.id }));
        return [...old, { op: 'modifier', add: makeModifier(armorBlessing(rule.name)) }];
      }
    }
    if (rule.kind !== 'create' && !rule.all) {
      attack = await pickWeapon(rule.name, eligibleWeapons(rule, catalog));
      if (!attack) return null;
    }
    let type = null;
    if (rule.choice) {
      type = await ask({ title: rule.name, message: rule.choice.message, actions: [...rule.choice.options, { label: 'Cancel', value: null }] });
      if (!type) return null;
    }
    if (rule.types) {
      type = await ask({ title: rule.name, message: 'Which damage type?', actions: [...rule.types.map((t) => ({ label: t.charAt(0).toUpperCase() + t.slice(1), value: t })), { label: 'Cancel', value: null }] });
      if (!type) return null;
    }
    const mod = makeModifier({ ...weaponModifier({ rule, attack, catalog, slot, type, abilityKey, origin }), ...(concentration ? { concentration } : {}) });
    const old = (state.modifiers ?? []).filter((m) => m.label === rule.name).map((m) => ({ op: 'modifier', remove: m.id }));
    return [...old, { op: 'modifier', add: withRounds(mod, state, rule.rounds) }];
  };

  const castSpell = async (origin, spell, slot = null, level = null) => {
    if (state.form && !state.form.spells && !(await confirm({ title: 'No spellcasting in this form', message: `${state.form.source}: you can't cast spells in this form. Cast anyway?`, confirmLabel: 'Cast anyway' }))) return;
    const transformRule = transformRuleOf(spell.name);
    const costs = spellCosts(spell, catalog);
    const paid = costs.filter((c) => c.cost === slot);
    let cost = paid[0] ?? costs[0];
    if (costs.length > 1 && paid.length !== 1) {
      cost = await askCost({ title: spell.name, costs: costs.map((c) => ({ ...c, available: costAvailable(c.cost, state) })), inCombat: !!state.combat });
      if (!cost) return;
    }
    if (cost.spend && leftOf(catalog, state, cost.spend.key) < cost.spend.amount
      && !(await confirm({ title: `Not enough ${cost.spend.name}`, message: `${cost.source} costs ${cost.spend.amount} ${cost.spend.name}. Cast anyway?`, confirmLabel: 'Cast anyway' }))) return;
    const ways = castWays(catalog, state, spell);
    let way = cost.noSlot ? { id: 'free', label: cost.source, level: spell.level, key: null, left: null } : ways.length === 1 && ways[0].left == null ? ways[0] : null;
    let onSelf = false;
    let summon = null;
    const rawSpell = resolveSpellObj(db, spell.name, spell.source);
    const summoning = (rawSpell?.miscTags ?? []).includes('SMN');
    const beasts = summoning ? await bestiary.load() : [];
    const creatures = !summoning ? [] : /^find familiar$/i.test(spell.name) ? familiarForms(beasts, familiarSpecialForms(chosenOptions(character, db))) : summonCreaturesFor(beasts, spell);
    const light = !creatures.length && isLightSummon(spell);
    let transformSelf = false;
    const stores = spell.level > 0 && !spell.itemUid && !cost.noSlot ? (catalog.spellStores ?? []).filter((s) => s.room >= spell.level && s.maxLevel >= spell.level) : [];
    const targeted = spellModifier(spell, catalog)?.self === false;
    const marks = spellMarks(spell);
    const aim = marks ? acts.aimOf('one') : spell.mechanics?.save && (!spell.mechanics.damage?.dice || spell.mechanics.damage.held) && !spell.mechanics.attack ? acts.aimOf('many') : null;
    const giftAt = (lv) => (marks ? null : giftOfSpell(spell, { raw: rawSpell, level: lv }));
    const giftAim = giftAt(spell.level) && acts.giveTo(giftAt(spell.level), aim);
    const shotsAt = (lv) => projectileCount(spell, lv, catalog.stats?.level ?? 1);
    const shotAim = spell.mechanics?.damage?.dice && (shotsAt(spell.level)?.count ?? 0) > 1 ? acts.aimOf('one') : null;
    let at = null;
    let byHand = false;
    if (!way || creatures.length || light || transformRule || stores.length || targeted || aim || giftAim || shotAim) {
      const r = await askCast({ catalog, state, origin, spell, level, creatures, light, transform: transformRule, stores, aim, spent: state.combat && cost.cost !== 'reaction' ? slotSpent(play.doc) : null, give: giftAim ? { aim: giftAim, at: giftAt } : null, shots: shotAim && { aim: shotAim, of: shotsAt } });
      if (!r) return;
      at = r.at;
      byHand = r.byHand;
      way = way ?? r.way;
      onSelf = giftAim ? at.includes(acts.you) : !!r.onSelf;
      summon = r.summon;
      transformSelf = giftAim ? onSelf : !!r.transform;
      if (r.store) {
        const spendOps = castEvent({ catalog, state, origin, spell, way }).ops.filter((o) => o.op === 'spend');
        record(storeSpellEvent({ character, store: r.store, spell, origin, way, spendOps: [...spendOps, ...(cost.spend ? [{ op: 'spend', key: cost.spend.key, amount: cost.spend.amount }] : [])] }), costOfActivation(cost.cost));
        return;
      }
    }
    if (way.stored) origin = { ...origin, saveDc: way.stored.dc ?? origin.saveDc, attackBonus: way.stored.attack ?? origin.attackBonus, abilityMod: way.stored.mod ?? origin.abilityMod };
    const gift = giftAim ? giftAt(way.level) : null;
    const others = gift ? at.filter((k) => k !== acts.you) : [];
    const effectChoice = gift?.choice ?? spellEffectChoice(spell, catalog);
    let choice = null;
    if (effectChoice && (spellModifier(spell, catalog)?.self || onSelf || others.length)) {
      choice = await askEffectChoice(spell.name, effectChoice);
      if (!choice) return;
    }
    const classLevel = character.classes?.find((c) => `class:${c.classId}` === origin.key)?.level ?? null;
    const turn = summon ? summonTurnOf([...(rawSpell?.entries ?? []), ...(rawSpell?.entriesHigherLevel ?? [])]) : null;
    const summonExtra = summon?.light
      ? lightOps({ state, spell, level: way.level, origin, catalog, rules: lightRulesOf(rawSpell?.entries), casterHpMax: hpView(state, catalog.stats?.hpMax ?? 0).max })
      : summon && !summon.pick ? summonOps({ state, creature: summon.creature, spell, level: way.level, variant: summon.variant, count: summon.count, origin, catalog, classLevel, turn }) : [];
    if (cost.spend && apotheosisApplies(catalog, { spendKey: cost.spend.key })) {
      const v = await askApotheosis(cost.label ?? spell.name);
      if (!v) return;
      if (v === 'free') cost = { ...cost, spend: null };
    }
    if (way.key && (way.left ?? 0) < 1 && !(await confirm({ title: 'Nothing left', message: `No ${way.label.toLowerCase()} is left. Cast anyway?`, confirmLabel: 'Cast anyway' }))) return;
    const weaponRule = weaponRuleOf(spell.name);
    let weaponOps = [];
    let strikeWith = null;
    if (weaponRule?.kind === 'strike') {
      strikeWith = await pickWeapon(spell.name, eligibleWeapons(weaponRule, catalog));
      if (!strikeWith) return;
    } else if (weaponRule) {
      weaponOps = await weaponStateOps(weaponRule, { slot: way.level, abilityKey: origin.ability, concentration: spell.concentration ? spell.key : null, origin });
      if (!weaponOps) return;
    }
    const beast = transformRule && (transformSelf || others.length) ? await chooseForm(transformRule) : null;
    if (transformRule && (transformSelf || others.length) && !beast) return;
    const beastTemp = beast ? formTempHp(transformRule, { stats: formStats(beast) }) : 0;
    const takeOp = way.stored ? takeStoredOp(character, way.stored.uid, way.stored.index) : null;
    const mark = marks && aim ? aim.targets.find((t) => at?.includes(t.key)) : null;
    const cast = castEvent({ catalog, state, origin, spell, way, onSelf, choice, mark: mark ? { key: mark.key, name: mark.name } : null });
    const asks = gift?.asksOf({ choice, level: way.level, origin }) ?? [];
    const given = others.length ? acts.give(tagged(cast), { label: spell.name, asks, conc: !!spell.concentration }, others) : cast;
    const mine = onSelf && !targeted ? asks.flatMap((x) => askEvents({ ask: { ...x, id: cast.id }, state, catalog })).flatMap((e) => e.ops) : [];
    const castEv = withOps(aim && !giftAim ? acts.aimed(cast, aim, at ?? []) : given, [...mine, ...(cost.spend ? [{ op: 'spend', key: cost.spend.key, amount: cost.spend.amount }] : []), ...summonExtra, ...(takeOp ? [takeOp] : [])]);
    const weaponPick = strikeWith?.name ?? (weaponOps.find((o) => o.add)?.add?.notes?.[0] ?? '').replace(`${spell.name}: `, '');
    record({ ...castEv, ops: [...castEv.ops, ...weaponOps], payload: { ...castEv.payload, ...(cost.cost === 'reaction' ? { reaction: true } : {}), ...(beast ? { beast: { name: beast.name, source: beast.source, temp: beastTemp } } : {}), ...(weaponPick && weaponPick !== spell.name ? { option: weaponPick } : {}) } }, costOfActivation(cost.cost));
    const tempFormula = spellTempFormula(spell, way.level);
    if (tempFormula) {
      const vigor = way.id === 'free' && spell.castType === 'will' && (catalog.features ?? []).includes('fiendish vigor') && /^false life$/i.test(spell.name);
      record(featureLogEvent({ catalog, state, feature: { name: spell.name }, roll: { label: vigor ? 'Temporary Hit Points (Fiendish Vigor: the highest number)' : 'Temporary Hit Points', formula: vigor ? withDiceMax(tempFormula, catalog.rollData) : tempFormula }, apply: 'temp' }));
    }
    if (strikeWith) {
      const atk = strikeAttack(strikeWith, weaponRule, catalog, origin.ability);
      rollAttack(atk);
      return;
    }
    if (weaponRule) return;
    if (summon?.pick) {
      setFormPick({ summon: { creatures, spell, level: way.level, origin, classLevel, turn, count: summon.count } });
      setPicker('form');
      return;
    }
    if (summon) setTab('Summons');
    if (beast) {
      const event = makeEvent('form', { label: `${transformRule.label}: ${beast.name}`, ops: transformSelf ? transformOps({ state, rule: transformRule, creature: beast, tempHp: beastTemp }) : [], payload: transformSelf ? { form: beast.name } : { logged: true } });
      const willing = others.filter((k) => !acts.foes.some((t) => t.key === k));
      if (transformSelf || willing.length) record(willing.length ? acts.give(event, { label: spell.name, asks: [{ what: 'form', rule: spell.name, beast: { name: beast.name, source: beast.source }, temp: beastTemp }], conc: !!spell.concentration, by: cast.id }, willing) : event);
      return;
    }
    if (spell.mechanics?.damage?.dice && spellEffectReplacesRoll(spell, catalog)) return;
    if (spell.mechanics?.damage?.later && (summon?.light || isZoneSpell(spell, catalog))) return;
    const pieces = summon?.light ? summonExtra.find((o) => o.add?.light?.count)?.add : null;
    if (pieces) {
      await rollPieces(pieces, origin, spell);
      return;
    }
    const shots = shotsAt(way.level);
    if (shots && spell.mechanics?.damage?.dice) {
      await rollShots(origin, spell, way.level, shots, shotAim && at.length ? { at, targets: shotAim.targets, byHand } : null);
      return;
    }
    if (spell.mechanics?.attack) rollAttack(spellAttackOf(origin, spell, way.level));
    else if (spell.mechanics?.damage?.dice) rollDamage(spellAttackOf(origin, spell, way.level), { critical: !!spell.mechanics.damage.onHit && lastAttackCritical(play.doc) });
    else if (spell.mechanics?.heal?.dice) rollSpellHeal(origin, spell, way.level);
  };

  /** Os projéteis já com alvo: um ataque por raio, um depois do outro, ou o dano de todos numa rolagem, com uma parte por alvo. */
  const fireShots = async (atk, name, noun, { at, targets, byHand }) => {
    if (atk.attack) {
      for (const [i, key] of at.entries()) {
        const beam = { ...atk, each: true, name: `${name} (${noun} ${i + 1} of ${at.length})` };
        const { dialog, effects, edges } = attackPlan(beam);
        setAim({ harm: [key] });
        const quick = !byHand && !!straight({ dialog, effects: [...effects, ...edges(targets)], targets, keys: [key] });
        const done = await rollAttack(beam, quick);
        if (!done) return;
        if (quick && i < at.length - 1) await desk.still();
      }
      return;
    }
    const shares = shotShares(at, targets);
    const all = { ...atk, name: `${name} (${at.length} ${noun}${at.length > 1 ? 's' : ''})` };
    const hail = shares.length > 1 ? splitShots(all, shares, noun) : { ...all, damage: { ...atk.damage, dice: timesFormula(atk.damage.dice, at.length), bonus: (atk.damage.bonus ?? 0) * at.length } };
    setAim({ harm: shares.map((s) => s.key) });
    await rollDamage(hail, {}, !!straight({ ...damagePlan(hail), targets, keys: shares.map((s) => s.key) }));
  };

  /** Os projéteis da magia: um ataque por raio (o dano sai do card de cada um), ou o dano por alvo, quantos dardos em cada; `aimed`, os que já têm alvo. */
  const rollShots = async (origin, spell, level, { count, noun }, aimed = null) => {
    const atk = spellAttackOf(origin, spell, level);
    if (aimed) return fireShots(atk, spell.name, noun, aimed);
    if (atk.attack) {
      for (let i = 0; i < count; i += 1) await rollAttack({ ...atk, each: true, name: `${spell.name} (${noun} ${i + 1} of ${count})` });
      return;
    }
    let left = count;
    const castUsed = [];
    while (left > 0) {
      const r = left === 1 ? { action: true, values: { n: '1' } } : await ask({
        title: spell.name,
        message: `${left} ${noun}s left. How many hit this target?`,
        fields: [{ type: 'select', name: 'n', label: `${noun[0].toUpperCase()}${noun.slice(1)}s`, default: String(left), options: Array.from({ length: left }, (_, i) => ({ label: String(i + 1), value: String(i + 1) })) }],
        actions: [{ label: 'Cancel', value: false }, { label: 'Roll', value: true, tone: 'primary' }],
      });
      const k = Number(r?.values?.n);
      if (!r?.action || !k) return;
      const applied = await rollDamage({ ...atk, name: `${spell.name} (${k} ${noun}${k > 1 ? 's' : ''})`, damage: { ...atk.damage, dice: timesFormula(atk.damage.dice, k), bonus: (atk.damage.bonus ?? 0) * k } }, { castUsed });
      castUsed.push(...(applied?.oncePerCast ?? []));
      left -= k;
    }
  };

  /** O "Use" da magia de área ativa: encerrar (a concentração ou a magia), lançar de novo ou rolar o dano de novo. */
  const useZone = async (origin, spell) => {
    const zone = activeZone(state, spell);
    if (!zone) return castSpell(origin, spell);
    const choice = await ask({
      title: spell.name,
      message: `${spell.name} is active (level ${zone.level}). What happens now?`,
      actions: [
        { label: 'Cancel', value: null },
        { label: zone.concentration ? 'End concentration' : 'End the spell', value: 'end', tone: 'danger' },
        { label: 'Cast again', value: 'recast' },
        { label: 'Damage again', value: 'damage', tone: 'primary' },
      ],
    });
    if (choice === 'end') record(endZoneEvent({ state, spell }));
    else if (choice === 'recast') castSpell(origin, spell);
    else if (choice === 'damage') {
      const atk = { ...spellAttackOf(origin, spell, zone.level), name: `${spell.name} (again)` };
      if (atk.attack) rollAttack(atk);
      else zoneDamage(atk, spell);
    }
  };

  /** O dano de novo da magia de área ativa: o extra de uma rolagem por lançamento já usado vem desligado. */
  const zoneDamage = (atk, spell, opts = {}) =>
    rollDamage(atk, { ...opts, castUsed: activeZone(state, spell)?.castUsed ?? [] }, false, false, null, (options) => zoneUsedOps(state, spell, options.applied?.oncePerCast));

  /** Rola a cura de uma magia; o diálogo pergunta se é no próprio personagem. */
  const rollSpellHeal = (origin, spell, level, quick = false) =>
    roll(
      (options) => spellHealEvent({ catalog, state, origin, spell, level, options }),
      { title: `${spell.name}: healing`, kind: 'damage', parts: healParts(origin, spell, level, catalog), rollData: catalog.rollData, healOption: true, aim: 'heal' },
      quick,
    );

  /** Os botões do cartão de uma magia lançada: ataque, dano e cura no círculo dela. */
  const spellRoll = (spellKey, level, kind) => {
    const origin = catalog.spells.find((o) => o.spells.some((s) => s.key === spellKey));
    const spell = origin?.spells.find((s) => s.key === spellKey);
    if (!spell) {
      alert({ title: 'Spell not found', message: 'This spell is no longer on the character.' });
      return;
    }
    if (kind === 'attack') rollAttack(spellAttackOf(origin, spell, level));
    else if (kind === 'damage') rollDamage(spellAttackOf(origin, spell, level));
    else rollSpellHeal(origin, spell, level);
  };

  /** A rolagem de uma instância leve (Spiritual Weapon de novo): a da magia, no círculo gravado, com o custo que a prosa diz. */
  const lightRoll = (group, kind) => {
    const origin = catalog.spells.find((o) => o.spells.some((s) => s.key === group.spell?.key));
    const spell = origin?.spells.find((s) => s.key === group.spell?.key);
    if (!spell) {
      alert({ title: 'Spell not found', message: 'This spell is no longer on the character.' });
      return;
    }
    const cost = costOfActivation(group.turn?.command);
    const pay = cost ? [economyOp(state, cost)].filter(Boolean) : [];
    if (kind === 'use') {
      const ev = withOps(featureLogEvent({ catalog, state, feature: { name: spell.name }, option: 'Again' }), pay);
      record({ ...ev, payload: { ...ev.payload, spellKey: spell.key } });
      return;
    }
    const rollPay = FREE_LIGHT_ROLLS.has(spell.name.toLowerCase()) ? [] : pay;
    if (group.light?.count && kind === 'damage') return rollPieces(group, origin, spell, rollPay);
    const repeat = group.light?.repeat;
    const atk = repeat
      ? { key: `${spell.key}#again`, kind: 'spell', name: `${spell.name} (again)`, attack: repeat.attack ? { bonus: origin.attackBonus ?? 0 } : null, damage: { dice: repeat.dice, bonus: 0, types: [repeat.type] }, versatile: null }
      : spellAttackOf(origin, spell, group.ctx?.spellLevel ?? spell.level);
    if (kind === 'attack') rollAttack(atk, false, false, null, rollPay);
    else if (kind === 'damage') rollDamage(atk, {}, false, false, null, rollPay);
    else rollSpellHeal(origin, spell, group.ctx?.spellLevel ?? spell.level);
  };

  /** Gasta um ou mais pedaços da magia (os meteoros do Melf's) e rola o dano de cada um; o último acaba a magia. */
  const rollPieces = async (group, origin, spell, pay = []) => {
    const count = group.light.count;
    if (count.left < 1) return;
    const most = Math.min(count.most ?? 1, count.left);
    const n = most > 1
      ? await ask({ title: spell.name, message: `${count.left} of ${count.max} ${count.noun}s left. How many do you send?`, actions: [{ label: 'Cancel', value: 0 }, { label: `One ${count.noun}`, value: 1 }, { label: `${most} ${count.noun}s`, value: most, tone: 'primary' }] })
      : 1;
    if (!n) return;
    const last = count.left - n <= 0;
    const spend = [{ op: 'summon', id: group.id, count: -n }, ...(last ? [{ op: 'summon', remove: group.id }, ...(group.concentration ? [{ op: 'concentration', value: null }] : [])] : [])];
    const atk = spellAttackOf(origin, spell, group.ctx?.spellLevel ?? spell.level);
    const castUsed = [...(group.castUsed ?? [])];
    for (let i = 0; i < n; i += 1) {
      const used = (options) => {
        const fresh = (options.applied?.oncePerCast ?? []).filter((id) => !castUsed.includes(id));
        return !last && fresh.length ? [{ op: 'summon', id: group.id, castUsed: fresh }] : [];
      };
      const applied = await rollDamage({ ...atk, name: n > 1 ? `${spell.name} (${count.noun} ${i + 1} of ${n})` : spell.name }, { castUsed }, false, false, null, (options) => [...(i === 0 ? [...pay, ...spend] : []), ...used(options)]);
      castUsed.push(...(applied?.oncePerCast ?? []));
    }
  };

  /** O que a instância leve rola: ataque, dano ou cura da magia. */
  const lightKinds = (group) => {
    const paid = group.turn?.command === 'bonus' || group.turn?.command === 'action';
    const repeat = group.light?.repeat;
    const spell = catalog.spells.flatMap((o) => o.spells).find((s) => s.key === group.spell?.key);
    const m = spell?.mechanics ?? {};
    const rolls = repeat ? [repeat.attack && 'attack', 'damage'] : [m.attack && 'attack', m.damage?.dice && 'damage', m.heal?.dice && 'heal'];
    const out = rolls.filter(Boolean);
    return paid && (group.light?.moves || !out.length) ? [...out, 'use'] : out;
  };

  /** A escolha do descanso (o Trance): abre a janela e grava o que foi aprendido, no lugar da escolha que ainda vale. */
  const learnOnRest = async (rule, now, replace = null) => {
    const got = await new Promise((resolve) => setLearning({ rule, now, resolve }));
    setLearning(null);
    if (!got) return;
    const event = modifierEvent({ modifier: makeModifier(restProficiencyModifier({ ...got, feature: rule.feature, skillLabel: (k) => SKILL_LABEL[k] ?? k })) });
    record(replace ? withOps(event, [{ op: 'modifier', remove: replace }]) : event);
  };

  /** Escolher ou trocar, pela aba Features, o que o descanso deu. */
  const relearn = (rule) => {
    const now = learnedNow(state.modifiers, rule.feature);
    return learnOnRest(rule, now, now?.id ?? null);
  };

  /** O descanso longo: mostra o que vai voltar e grava. */
  const longRest = async () => {
    const event = longRestEvent({ state, catalog });
    const lines = event.payload.lines;
    const ok = await confirm({
      title: 'Long rest',
      message: [fight && 'In the middle of a fight, make sure the DM agrees.', ...(lines.length ? lines.map((l) => `${l.name}: ${l.detail}`) : ['You are fully rested; nothing to recover.'])].filter(Boolean).join('\n'),
      confirmLabel: 'Finish long rest',
    });
    if (!ok) return;
    await restScene({ kind: 'long' });
    record(event);
    const learned = state.modifiers;
    for (const rule of restProficiencies(catalog)) await learnOnRest(rule, learnedNow(learned, rule.feature));
  };


  /** Os efeitos de um teste, com a vantagem que a perícia dá ao teste de uma ferramenta. */
  const testEffects = (test) => [...(test.type === 'skill' ? rollEdges({ places, senses, roll: { kind: 'check', skill: test.id } }) : []), ...rollEffects(state, catalog, rollOf(catalog, test)), ...(test.type === 'tool' && test.proficient ? toolSkillEffects(catalog, test.id, SKILL_LABEL) : [])];

  const rollTest = (test, name, quick, cost = null, extraOps = [], also = null) =>
    roll(
      (options) => withOps(rollTestEvent({ catalog, test, name, options }), extraOps),
      { title: name, also, kind: 'd20', parts: testParts(catalog, test), rollData: catalog.rollData, cover: state.combat && test.type === 'save' && test.id === 'dex' ? 'save' : null },
      quick,
      testEffects(test),
      cost,
    );

  /** O Check de um atributo: escolhe a perícia (ou o teste puro) e rola. */
  const checkAbility = async (ability) => {
    const r = await askSkillCheck({ catalog, state, ability });
    if (r) rollTest(r.test, r.name);
  };

  const saveAbility = (ability, quick) => rollTest({ type: 'save', id: ability }, `${ABILITY_FULL[ability]} save`, quick);

  /** O que a rolagem de um pedido do mestre põe na janela. */
  const askedPlan = (ask) => {
    const check = ask.what === 'check';
    const totalOf = (id) => testBreakdown(catalog, state, { type: 'save', id }).total;
    const saves = ask.or && totalOf(ask.or) > totalOf(ask.ability) ? ask.or : ask.ability;
    const test = ask.tool ? toolTest(ask.tool, 'dex') : check ? { type: 'skill', id: skillCode(ask.skill) } : { type: 'save', id: saves };
    const name = check ? askText(ask) : `${ABILITY_FULL[saves]} save`;
    const why = check ? 'The DM asked for it' : `DC ${ask.dc}${ask.from ? `, from ${ask.from}` : ''}`;
    return { test, name, dialog: { title: name, kind: 'd20', parts: testParts(catalog, test), rollData: catalog.rollData, defaultMode: ask.mode, note: `${why}. The result goes to the DM` }, effects: testEffects(test) };
  };

  /** A salvaguarda ou o teste que o mestre pediu: resolve com o total, ou null se o jogador fechou a rolagem; `quick` rola direto. */
  const rollAsked = async (ask, quick = false) => {
    const { test, name, dialog, effects } = askedPlan(ask);
    let total = null;
    await roll(
      (options) => {
        const event = rollTestEvent({ catalog, test, name, options });
        total = event.rolls.total;
        return { ...event, payload: { ...event.payload, asked: ask } };
      },
      { ...dialog, told: true },
      quick,
      effects,
    );
    return total;
  };
  useTableAsks({ characterId: character.id, ready: !!play.state, catalog, record: play.record, rollAsked });

  /** O teste de uma ferramenta; quem não é proficiente nela rola só o atributo. */
  const toolTest = (id, ability) => ({ type: 'tool', id, ability, proficient: (derived.tools ?? []).some((t) => t.toLowerCase() === id.toLowerCase()) });

  /** O teste de uma ferramenta: pergunta o atributo e rola. */
  const rollTool = async (name, cost = null) => {
    const r = await ask({
      title: name,
      message: 'Which ability does this check use? The DM says; Dexterity is the usual one for hands-on tools.',
      fields: [{ type: 'select', name: 'ability', label: 'Ability', default: 'dex', options: ['dex', 'int', 'wis', 'str', 'con', 'cha'].map((a) => ({ label: ABILITY_FULL[a], value: a })) }],
      actions: [{ label: 'Cancel', value: false }, { label: 'Next', value: true, tone: 'primary' }],
    });
    const ability = r?.values?.ability;
    if (r?.action && ability) rollTest(toolTest(name, ability), `${name} (${ABILITY_FULL[ability]})`, false, cost);
  };

  /** As vistas dos grupos de summon: a criatura resolvida e os PV de cada membro (com as invocações do familiar). */
  const summonViews = (state.summons ?? []).map((g) =>
    summonGroupView(g, bestiary.list.find((m) => m.name === g.ref?.name && m.source === g.ref?.source) ?? null, catalog.features ?? []));

  /** A linha dos summons no controle de turno: quem age e como. */

  /** Dano ou cura num membro de um summon, pelo valor digitado. */
  const summonHp = async (group, member, kind) => {
    const vitals = { current: member.current ?? 0, max: member.max ?? member.current ?? 0, temp: member.temp ?? 0 };
    const r = kind === 'hurt' ? await askHurt({ title: `${group.label}: hurt`, vitals }) : await askHeal({ title: `${group.label}: heal`, vitals, maxNote: 'Like Aid: stays until you change it or the summon leaves.' });
    if (!r) return;
    record(summonVitalsEvent({ group, member, kind: kind === 'hurt' ? 'hurt' : r.kind, amount: r.amount, replace: r.replace, affectMax: r.affectMax }));
  };

  /** O ataque e o dano de uma ação de summon, sem os efeitos do jogador; os alvos e o cartão do mestre são os mesmos. */
  const summonRoll = (view, action, kind, critical = false) => {
    const base = summonAttack(view.group, action, view.stats);
    const typeOptions = summonDamageTypes(view, catalog, action);
    const atk = typeOptions && base.damage ? { ...base, damage: { ...base.damage, typeOptions } } : base;
    if (kind === 'attack') {
      const melee = !/ranged/.test(action.attack?.kind ?? '');
      const lit = (targets) => rollEdges({ places, senses: view.stats?.senses, roll: { kind: 'attack', ranged: !melee }, targets });
      roll((options) => rollAttackEvent({ catalog, attack: atk, options }), { title: `${atk.name}: attack`, aim: 'one', cover: 'attack', edges: (targets) => [...lit(targets), ...targetEdges(targets, { melee })], kind: 'd20', parts: [{ label: 'Attack', formula: atk.attack?.bonus ?? 0 }], rollData: catalog.rollData }, false, []);
    } else {
      roll((options) => rollDamageEvent({ catalog, attack: atk, options }), { title: `${atk.name}: damage`, aim: canCrit(atk) ? 'one' : 'many', kind: 'damage', parts: damageParts(atk), rollData: catalog.rollData, defaultCritical: critical && canCrit(atk), canCrit: canCrit(atk), damageTypes: typeOptions }, false, [...summonConditionalEffects(action, view.stats), ...summonRiders(view, catalog, state, action)]);
    }
  };

  /** O companheiro de uma feature de classe (Steel Defender, Primal Companion): escolhe a criatura e invoca. */
  async function summonFromFeature(feature) {
    const all = await bestiary.load();
    const list = featureSummons(all, feature.name, feature.source);
    if (!list.length) {
      await alert({ title: feature.name, message: missingCreature(all) });
      return;
    }
    let creature = list[0];
    if (list.length > 1) {
      const r = await ask({
        title: feature.name,
        fields: [{ type: 'select', name: 'c', label: 'Creature', default: '0', options: list.map((c, i) => ({ label: c.name, value: String(i) })) }],
        actions: [{ label: 'Cancel', value: false }, { label: 'Summon', value: true, tone: 'primary' }],
      });
      if (!r?.action) return;
      creature = list[Number(r.values?.c) || 0];
    }
    const cls = character.classes?.find((c) => {
      const co = resolveClassObj(db, c.classId, c.source);
      const so = c.subclassId ? resolveSubclassObj(db, c.classId, c.subclassId, c.subclassSource) : null;
      return co?.name === feature.section || so?.name === feature.section;
    }) ?? character.classes?.[0];
    const origin = catalog.spells?.find((o) => o.key === `class:${cls?.classId}`) ?? null;
    const turn = summonTurnOf([...(feature.entries ?? []), ...(creature.trait ?? []), ...(creature.actionEntries ?? [])]);
    const ops = summonOps({ state, creature, spell: null, level: null, origin, catalog, classLevel: cls?.level ?? null, turn, feature: feature.name });
    record(makeEvent('summon', { label: `${creature.name} summoned`, ops, payload: { summon: creature.name } }));
    setTab('Summons');
  }

  /** O Wild Shape: escolhe uma das formas conhecidas, gasta o uso e a Ação Bônus. */
  const transformWildShape = async (feature) => {
    const known = character.wildShapeForms ?? [];
    if (!known.length) {
      await alert({ title: 'No known forms', message: 'Choose your Wild Shape forms in Build mode, on the Class tab.' });
      return;
    }
    const r = await ask({
      title: feature.name,
      fields: [{ type: 'select', name: 'f', label: 'Form', default: '0', options: known.map((f, i) => ({ label: f.name, value: String(i) })) }],
      actions: [{ label: 'Cancel', value: false }, { label: 'Transform', value: true, tone: 'primary' }],
    });
    if (!r?.action) return;
    const pick = known[Number(r.values?.f) || 0];
    const list = await bestiary.load();
    const creature = list.find((m) => m.name === pick.name && m.source === pick.source) ?? list.find((m) => m.name === pick.name);
    if (!creature) {
      await alert({ title: pick.name, message: missingCreature(list) });
      return;
    }
    const ws = (character.classes ?? []).map((c) => wildShapeOf(db, c)).find(Boolean);
    const rule = transformRuleOf('wild shape');
    const pool = baseCatalog.resources.find((x) => String(x.name).toLowerCase() === 'wild shape');
    if (pool && leftOf(baseCatalog, state, pool.key) < 1
      && !(await confirm({ title: 'No Wild Shape left', message: 'You have no uses of Wild Shape left. Transform anyway?', confirmLabel: 'Transform anyway' }))) return;
    const wis = baseCatalog.rollData?.abilities?.wis?.mod ?? 0;
    const ops = [
      ...(pool ? [{ op: 'spend', key: pool.key, amount: 1 }] : []),
      ...transformOps({
        state, rule, creature,
        tempHp: formTempHp(rule, { classLevel: ws?.level ?? 0, circleForms: !!ws?.circleForms }),
        acFloor: ws?.circleForms ? 13 + wis : null,
        spells: baseCatalog.features.includes('beast spells'),
      }),
    ];
    record(makeEvent('form', { label: `Wild Shape: ${creature.name}`, ops, payload: { form: creature.name } }), 'bonus');
  };

  /** A forma escolhida no painel depois de uma magia de transformação. */
  const pickForm = (m) => {
    const pick = formPick?.summon;
    setPicker(null);
    setFormPick(null);
    if (pick) {
      const ops = summonOps({ state, creature: m, spell: pick.spell, level: pick.level, count: pick.count, origin: pick.origin, catalog, classLevel: pick.classLevel, turn: pick.turn });
      record(makeEvent('summon', { label: `${m.name} summoned`, ops, payload: { summon: m.name } }));
      setTab('Summons');
      return;
    }
    formPick?.resolve?.(m);
  };

  /** Pergunta a forma de uma magia de transformação antes de lançá-la; null se fechou. */
  const chooseForm = async (rule) => {
    await bestiary.load();
    return new Promise((resolve) => {
      setFormPick({ rule, resolve });
      setPicker('form');
    });
  };

  /** Sai da forma (o Wild Shape gasta a Ação Bônus). */
  const revertForm = () => {
    if (!state.form) return;
    record(makeEvent('form', { label: `${state.form.label} ends`, ops: revertOps(state), payload: { reverted: true } }), state.form.kind === 'wildShape' ? 'bonus' : null);
  };

  /** O estado vivo que os cards do histórico leem: os summons em campo e o evento da forma atual. */
  const adjust = desk.adjustOf(play.doc);
  const historyLive = {
    actionsOf: (event) => [
      ...(adjust && desk.lastId === event.id ? [{ label: 'Adjust', onClick: adjust }] : []),
      ...(canEditRoll(event) ? [{ label: 'Change', onClick: () => changeRoll(event) }] : []),
    ],
    summons: new Set((state.summons ?? []).map((g) => g.id)),
    form: state.form,
    formEventId: state.form ? formEventId(play.doc) : null,
    onRevert: revertForm,
    onDismiss: (id) => {
      const group = (state.summons ?? []).find((g) => g.id === id);
      if (group) dismissSummon(group);
    },
    castTriggersOf: (event) => castTriggers(event, catalog),
    canRerollDice: (event) => rerollDiceOptions(event, catalog, state).length > 0,
    onRerollDice: rerollDiceFromHistory,
    onCastTrigger: (t) => record(t.recall ? spellRecallEvent({ trigger: t }) : t.regain ? slotRegainEvent({ catalog, state, trigger: t }) : featureLogEvent({ catalog, state, feature: { name: t.label.split(':')[0] }, roll: { label: t.label, formula: t.formula }, apply: t.apply })),
  };

  /** Dispensa o grupo, perguntando antes. */
  const dismissSummon = async (group) => {
    if (await confirm({ title: `Dismiss ${group.label}?`, message: 'It leaves the Summons tab. You can undo it in the history.', confirmLabel: 'Dismiss' })) record(dismissEvent(group));
  };

  /** As magias que somam a um acerto deste ataque (Divine Smite). */
  const hitSpellsOf = (attack) => (attack && ['weapon', 'unarmed'].includes(attack.kind)
    ? hitSpells({ catalog, state, melee: isMelee(attack), conditionOf: (s) => resolveSpellObj(db, s.name, s.source)?.time?.[0]?.condition })
    : []);

  /** Lança uma delas, depois de escolher qual. */
  const castOnHit = async (attack) => {
    const list = hitSpellsOf(attack);
    const pick = list.length > 1
      ? await ask({ title: 'On this hit', message: 'Which spell? It takes your bonus action, and its damage adds to the hit.', actions: [...list.map((x, i) => ({ label: x.spell.name, value: i })), { label: 'Cancel', value: null }] })
      : 0;
    if (list[pick]) await castSpell(list[pick].origin, list[pick].spell, 'bonus');
  };

  /** O que a rolagem de um ataque põe na janela: o diálogo, os efeitos e, por alvo, o que muda nela. */
  const attackPlan = (attack) => ({
    dialog: {
      title: `${attack.name}: attack`,
      kind: 'd20',
      parts: attack.toHit?.parts ?? [{ label: 'Spell attack', formula: attack.attack?.bonus ?? 0 }],
      rollData: catalog.rollData,
      note: attackNotes(attack, catalog),
    },
    effects: rollEffects(state, catalog, attackRollContext(attack, 'attack', catalog)),
    edges: (targets) => [...rollEdges({ places, senses, roll: { kind: 'attack', ranged: attack.kind === 'weapon' && !isMelee(attack) }, targets }), ...targetEdges(targets, { melee: isMelee(attack) }), ...rangeEdges(attack)],
  });

  const rollAttack = (attack, quick, spend = false, cost = 'action', extraOps = []) => {
    const { dialog, effects, edges } = attackPlan(attack);
    return roll(
      (options) => {
        const event = withOps(rollAttackEvent({ catalog, attack, options }), extraOps);
        return spend ? withAmmo(event, attack) : event;
      },
      {
        ...dialog,
        aim: 'one',
        cover: 'attack',
        edges,
        also: (event) => (hitSpellsOf(attack).length ? { ...event, payload: { ...event.payload, smite: true } } : event),
      },
      quick,
      effects,
      spend ? cost : null,
    );
  };

  /** A munição gasta pelo ataque, no mesmo evento. */
  const withAmmo = (event, attack) => {
    if (trackAmmo === false) return event;
    const ammo = ammoOps({ character, derivedInventory: derived.inventory, attack });
    return { ...event, ops: [...event.ops, ...ammo.ops], payload: { ...event.payload, ammo: ammo.ammo, ammoLeft: ammo.left, ammoMissing: ammo.missing } };
  };

  /** O que a rolagem de dano de um ataque põe na janela: o diálogo e os efeitos. */
  const damagePlan = (attack, { critical = false, castUsed = [], mode = null } = {}) => ({
    dialog: {
      title: `${attack.name}: damage`,
      kind: 'damage',
      parts: damageParts(attack),
      rollData: catalog.rollData,
      defaultCritical: critical && canCrit(attack),
      canCrit: canCrit(attack),
      versatileDice: attack.versatile ?? null,
      hands: attack.hands ?? null,
      defaultGrip: defaultGrip(attack, catalog),
      shield: catalog.shield ?? null,
      damageTypes: attack.damage?.typeOptions ?? null,
      note: [attack.save ? `The target makes a DC ${attack.save.dc} ${ABILITY_FULL[attack.save.ability] ?? ''} saving throw` : '', attackNotes(attack, catalog)].filter(Boolean).join('. '),
    },
    effects: [...sneakEffects(castOnceEffects(rollEffects(state, catalog, attackRollContext(attack, 'damage', catalog)), castUsed), sneakOn({ attack, mode, doc: play.doc })), ...woundedEffects(attack), ...(attack.extras ?? []), ...itemExtraEffects(attack)],
  });

  const rollDamage = (attack, opts = {}, quick = false, spend = false, cost = null, extraOps = []) => {
    const { dialog, effects } = damagePlan(attack, opts);
    return roll(
      (options) => {
        const event = withOps(rollDamageEvent({ catalog, attack, options, after: opts.after }), typeof extraOps === 'function' ? extraOps(options) : extraOps);
        return spend ? withAmmo(event, attack) : event;
      },
      {
        ...dialog,
        aim: canCrit(attack) ? 'one' : 'many',
        also: (event) => (state.combat && masteryOf(attack, catalog)?.id === 'vex' ? withOps(event, vexOps({ state, clock, you: acts.you, target: event.payload.at?.[0] ?? null })) : event),
      },
      quick,
      effects,
      spend ? cost : null,
    );
  };

  /** O ataque ou o dano de uma arma, pelo botão tocado: o custo do turno, o passo do Extra Attack e a munição vão em quem for rolado. */
  const attackOrDamage = (attack, kind, cost, extraOps = []) =>
    kind === 'damage' ? rollDamage(attack, {}, false, true, cost, extraOps) : rollAttack(attack, false, true, cost, extraOps);

  /** Agarrar ou empurrar com o Unarmed Strike: o alvo faz a salvaguarda, que o mestre recebe pronta. */
  const holdOn = async (attack, kind, cost, extraOps = []) => {
    const aim = acts.aimOf('one');
    const r = await askHold({ hold: HOLDS.find((h) => h.id === kind), dc: holdDc(attack, catalog), aim });
    if (!r) return;
    const event = withOps(holdEvent({ attack, catalog, kind, choice: r.choice }), extraOps);
    record(aim ? acts.aimed(event, aim, r.at) : event, cost);
  };

  /** O ataque ou o dano de uma arma na aba Inventory: o mesmo da ação Attack (o passo do Extra Attack, o gasto, a munição). */
  const attackFromInventory = (attack, kind) => {
    const step = attackStepOp(catalog, state);
    attackOrDamage(attack, kind, step ? null : 'action', step ? [step] : []);
  };

  /** A criatura invocada de um ataque do histórico, com a ação dela. */
  const petOf = (attackKey) => summonViews.flatMap((view) => [...(view.stats?.actions ?? []), ...(view.stats?.bonus ?? []), ...(view.stats?.reactions ?? [])].map((action) => ({ view, action }))).find(({ view, action }) => summonAttack(view.group, action, view.stats).key === attackKey);

  /** O ataque de uma chave do histórico, e a magia dele, se é de uma. */
  const attackOfKey = (attackKey, { level = null, name = null } = {}) => {
    const offhand = String(attackKey).endsWith('#offhand');
    const base = attackByKey(catalog, offhand ? String(attackKey).slice(0, -'#offhand'.length) : attackKey);
    const origin = base ? null : catalog.spells.find((o) => o.spells.some((s) => s.key === attackKey));
    const spell = origin?.spells.find((s) => s.key === attackKey);
    const fromSpell = spell ? { ...spellAttackOf(origin, spell, level ?? spell.level), ...(name ? { name } : {}) } : null;
    return { attack: (base && offhand ? offhandAttack(base, catalog) : base ?? fromSpell ?? strikeFromKey(attackKey, catalog)) ?? null, spell };
  };

  /** O "Roll damage" do cartão de um ataque no histórico; `quick` rola direto. */
  const damageFromHistory = async (attackKey, { quick = false, ...opts } = {}) => {
    const pet = petOf(attackKey);
    if (pet) return summonRoll(pet.view, pet.action, 'damage', !!opts.critical);
    const { attack, spell } = attackOfKey(attackKey, opts);
    if (!attack) {
      alert({ title: 'Attack not found', message: 'This attack is no longer on the character.' });
      return;
    }
    if (spell && activeZone(state, spell)) return zoneDamage(attack, spell, opts);
    const second = attack.strike ? strikeFromKey(`${attackKey}#second`, catalog) : null;
    if (second) {
      const kind = await ask({
        title: attack.name,
        message: 'Which damage?',
        actions: [
          { label: 'Cancel', value: null },
          { label: `${second.label} (${damageText(second, state, catalog)})`, value: 'second' },
          { label: `Hit (${damageText(attack, state, catalog)})`, value: 'hit', tone: 'primary' },
        ],
      });
      if (kind === 'second') return rollDamage(second, opts);
      if (kind !== 'hit') return;
    }
    rollDamage(attack, opts, quick);
  };

  /** Usa um consumível; a poção de cura pergunta se é bebida ou dada. */
  const consumeItem = async (entry) => {
    let applyHeal = true;
    let who = null;
    if (healOf(entry.raw)) {
      const r = await ask({
        title: entry.raw.name,
        message: 'Drink it yourself, or give it to someone else? Either way one is spent.',
        actions: [{ label: 'Cancel', value: null }, { label: 'Give it', value: 'other' }, { label: 'Drink', value: 'self', tone: 'primary' }],
      });
      if (!r) return;
      applyHeal = r === 'self';
      const aim = applyHeal ? null : acts.giveTo({ limit: 1, single: true, self: false });
      who = aim && (await askWho({ title: `Give the ${entry.raw.name}`, aim, note: 'They drink it now and get the Hit Points.' }));
      if (aim && !who) return;
    }
    let event;
    try {
      event = itemUseEvent({ catalog, state, character, entry, options: { applyHeal } });
      if (who) event = acts.aimed(event, { ...acts.giveTo({ single: true }), heal: true }, who.at);
    } catch (e) {
      await problem(rollProblem(e, 'Nothing was used'));
      return;
    }
    record(event, itemCostOf(entry.raw));
  };



  /** Passa um item a outro jogador da mesa. */
  const giveItem = async (entry) => {
    const have = rawEntry(character, entry.uid);
    const aim = acts.giveTo({ limit: 1, single: true, self: false, linked: true });
    const name = entry.customName || entry.raw?.name || 'the item';
    const r = have && (await askWho({ title: `Give ${name}`, aim, max: have.quantity ?? 1, note: 'It leaves your inventory and goes to theirs. In a fight, handing it over is your free object interaction.' }));
    if (!r) return;
    const event = makeEvent('item', { label: `Gave ${r.n > 1 ? `${r.n} x ` : ''}${name}`, ops: [quantityOp(character, entry.uid, -r.n)], payload: { uid: entry.uid } });
    record(acts.give(event, { label: name, asks: [itemAsk({ ...have, customName: have.customName || entry.raw?.name }, r.n)] }, r.at));
  };

  /** A Heroic Inspiration que ele ganharia já tendo a dele vai a um aliado. */
  const giveInspiration = async () => {
    const r = await askWho({ title: 'Heroic Inspiration', aim: acts.giveTo({ limit: 1, single: true, self: false, linked: true }), note: 'When you gain it and already have it, an ally without it can get it. Yours stays.' });
    if (r) record(acts.give(makeEvent('use', { label: 'Gave Heroic Inspiration', ops: [], payload: { logged: true } }), { label: 'Heroic Inspiration', asks: [GIVE_INSPIRATION] }, r.at));
  };

  /** O Help: num teste, contra um inimigo, ou para estabilizar quem está a 0. */
  const giveHelp = (item, r, cost, extra) => {
    if (r.mode === 'stable') {
      const build = (options) => {
        const e = withOps(rollTestEvent({ catalog, test: { type: 'skill', id: 'med' }, name: 'Stabilize: Medicine (DC 10)', options }), extra);
        return e.rolls.total >= 10 ? acts.give(e, { label: 'Stable', asks: [{ what: 'stable' }] }, r.at) : e;
      };
      const test = { type: 'skill', id: 'med' };
      roll(build, { title: 'Stabilize (DC 10)', kind: 'd20', parts: testParts(catalog, test), rollData: catalog.rollData }, false, rollEffects(state, catalog, rollOf(catalog, test)), cost);
      return;
    }
    const mark = r.foe ? { key: r.foe.key, name: r.foe.name } : null;
    const event = makeEvent('use', { label: item.name, ops: extra, payload: { logged: true, option: mark ? `against ${mark.name}` : SKILL_LABEL[r.skill] ?? null } });
    record(acts.give(event, { label: item.name, asks: helpAsks({ skill: r.skill, mark }), round: state.combat?.round ?? null }, r.at), cost);
  };

  const startCombat = async (quick) => {
    await roll(
      (options) => {
        const event = startCombatEvent({ catalog, options });
        return called ? { ...event, label: 'Initiative', ops: [], payload: { effects: event.payload.effects, called: true } } : event;
      },
      { title: 'Initiative', kind: 'd20', parts: testParts(catalog, { type: 'initiative' }), rollData: catalog.rollData, note: called ? 'The total goes to the DM' : 'Starts combat at round 1', after: (e) => sayInitiative(character.id, e.rolls.total) },
      quick,
      [...rollEffects(state, catalog, { kind: 'initiative', ability: 'dex' }), ...(called && surprised ? [SURPRISED] : [])],
    );
  };

  const rollInitiative = (quick) => (state.combat && !called ? rollTest({ type: 'initiative' }, 'Initiative', quick) : startCombat(quick));

  /** O Move e o Dash do card de movimento: quantos pés, e quanto sobra. */
  const moveCtx = () => {
    const prone = conditionList(state).ids.includes('prone');
    return {
      ways: moveWays({ speeds: effectiveSpeeds(catalog, state), reach: jump, prone, standFeet: standCost, jumpSpell: (state.modifiers ?? []).some((m) => m.label === 'Jump') }),
      leftOf: (speed) => movementLeft(state, speed),
      moved: state.combat?.used?.move ?? 0,
      prone,
    };
  };

  /** Anda ou corre; o Dash da janela da ação já traz os pés em `known`. */
  const moveFeet = async (dash, cost = 'action', extraOps = [], known = null) => {
    const r = known ?? await askMove({ dash, ...moveCtx(), cost: dash ? cost : null });
    if (!r) return;
    if (r.way.pose) {
      if (r.way.pose === 'stand') standUp();
      else setCondition('prone', 1);
      return;
    }
    const step = { state, speed: r.way.speed, feet: r.cost, text: moveText(r.way, r.feet, r.cost) };
    record(dash ? withOps(dashEvent({ ...step, cost }), extraOps) : moveEvent({ ...step, rule: r.way.rule }));
  };

  const walkSpeed = effectiveSpeed(catalog, state) ?? 0;
  const abilities = catalog.checks?.abilities ?? [];
  const jump = jumpReach({ scores: Object.fromEntries(abilities.map((a) => [a.ability, a.score])), mods: Object.fromEntries(abilities.map((a) => [a.ability, a.mod])), features: catalog.features });
  const standCost = standFeet(walkSpeed, catalog.featureList);
  const standUp = () => record(standUpEvent({ state, feet: standCost, speed: walkSpeed }));

  const inventoryUsable = derived.inventory;
  const actionCtx = useMemo(() => actionContext(catalog, state, inventoryUsable), [catalog, state, inventoryUsable]);
  const basicActions = useMemo(() => basicActionList(catalog, state, actionCtx), [catalog, state, actionCtx]);

  /** Gasta uma carga de um item mágico (delta positivo gasta), com o custo do turno. */
  const spendCharge = (resource, cost = 'action') => record(adjustResourceEvent({ catalog, key: resource.key, delta: 1 }), cost);

  /** Uma ação básica da aba Actions: pergunta como, e usa o fluxo que já existe. */
  const takeAction = async (item) => {
    const rule = (db?.actions?.action ?? []).find((a) => a.name === item.name && a.source === 'XPHB') ?? null;
    const help = item.name === 'Help' && acts.giveTo({ limit: 1, single: true, self: false });
    const r = await askAction({ item, ctx: help ? { ...actionCtx, help: { aim: help, foes: acts.foes } } : item.name === 'Dash' ? { ...actionCtx, move: moveCtx() } : actionCtx, catalog, state, rule });
    if (r) await doAction(item, r);
  };

  /** Faz o que se escolheu numa ação básica (`r`: { cost, kind, ... }). */
  const doAction = (item, r) => {
    if (r.kind === 'skill' && !r.name) r.name = `${item.name}: ${SKILL_LABEL[r.skill] ?? r.skill}${item.name === 'Hide' ? ' (DC 15)' : ''}`;
    const owner = r.cost.via ? catalog.actions.find((a) => a.key === r.cost.via.action) : null;
    const activity = owner?.activities.find((x) => x.id === r.cost.via.activity) ?? null;
    const viaEvent = owner && activity ? activityEvent({ catalog, state, action: owner, activity }) : null;
    const effect = viaEvent ? featureModifier(item.action, catalog) : null;
    const extra = [...(viaEvent?.ops ?? []), ...featureModifierOps(state, effect)];
    const cost = SPENDS.includes(r.cost.cost) ? r.cost.cost : null;
    const step = r.kind === 'attack' && item.name === 'Attack' && !r.cost.via && cost !== 'haste' ? attackStepOp(catalog, state) : null;
    if (r.kind === 'attack' && HOLDS.some((h) => h.id === r.roll)) return holdOn(r.attack, r.roll, step ? null : cost ?? 'action', step ? [...extra, step] : extra);
    if (r.kind === 'attack' && step) return attackOrDamage(r.attack, r.roll, null, [...extra, step]);
    if (r.kind === 'attack' && item.name === 'Two-Weapon Fighting') return attackOrDamage(offhandAttack(r.attack, catalog), r.roll, String(r.attack.mastery ?? '').toLowerCase() === 'nick' ? 'attack' : cost ?? 'bonus', extra);
    if (r.kind === 'attack') return attackOrDamage(r.attack, r.roll, cost ?? 'action', extra);
    if (r.kind === 'help') return giveHelp(item, r, cost, extra);
    if (r.kind === 'spell') return castSpell(r.origin, r.spell);
    if (r.kind === 'charge') return spendCharge(r.resource, cost);
    if (r.kind === 'item') return consumeItem(r.entry);
    if (r.kind === 'gear') return isTool(r.entry.raw.name) ? rollTool(r.entry.raw.name, cost) : record(makeEvent('use', { label: `Utilize: ${r.entry.raw.name}`, ops: extra, payload: { logged: true } }), cost);
    if (r.kind === 'skill') return rollTest({ type: 'skill', id: r.skill }, r.name, false, cost, extra, item.name === 'Hide' ? (event) => withOps({ ...event, payload: { ...event.payload, hide: true } }, hideOps(state, event.rolls.total)) : null);
    if (r.kind === 'dash') return moveFeet(true, cost, extra, r.move);
    if (r.kind === 'ready') return record(withOps(readyEvent({ state, trigger: r.trigger, cost }), extra));
    if (r.kind === 'readiedReaction') return record(readiedReactionEvent({ state }));
    if (r.kind === 'endConcentration') return endConcentration();
    if (viaEvent) return record(withOps(viaEvent, extra.slice(viaEvent.ops.length)), cost);
    const basic = item.action.activities[0];
    return applyFeature(item.action, { ...basic, activation: { ...basic.activation, type: r.cost.cost } });
  };

  /** Como foi o ataque de um evento, para o dano dele. */
  const damageOpts = (event, critical) => ({ critical: critical || !!event.payload?.critical || !!event.payload?.near, level: event.payload?.level ?? null, name: event.payload?.name ?? null, mode: event.rolls?.mode ?? null, after: event.id });

  /** O dano (ou a cura) que segue uma rolagem de ataque, em quem ela acertou. */
  const damageOf = (event, critical = false, quick = false, at = event.payload?.at?.map((t) => t.key)) => {
    if (event.kind === 'use') return featureEffectFromHistory(event);
    if (at?.length) setAim({ harm: at });
    return damageFromHistory(event.payload?.attackKey, { ...damageOpts(event, critical), quick });
  };

  /** A conta de uma rolagem sem nada a escolher além do alvo, para o botão que rola direto; null se a janela tem de abrir. */
  const straight = ({ dialog, effects, targets = null, keys = [] }) => {
    const own = effectsByAim(effects, targets && { targets }, keys).filter((e) => e.defaultOn || !(e.mark || e.wounded || e.on));
    if (mustAsk({ dialog, effects: own, physicalDice })) return null;
    const { text, faces, mode } = rollLabel({ dialog, effects: own });
    return { label: `Roll ${text}`, die: faces, mode };
  };

  /** O mesmo, do dano que segue um ataque. */
  const damageStep = (event, critical = false, at = event.payload?.at?.map((t) => t.key) ?? []) => {
    if (event.kind !== 'attack' || petOf(event.payload.attackKey)) return null;
    const { attack, spell } = attackOfKey(event.payload.attackKey, event.payload);
    if (!attack || (spell && activeZone(state, spell)) || (attack.strike && strikeFromKey(`${event.payload.attackKey}#second`, catalog))) return null;
    return straight({ ...damagePlan(attack, damageOpts(event, critical)), targets: acts.aimOf('one')?.targets, keys: at });
  };

  /** Quantos ataques da ação Attack ainda restam depois deste, com a mesma arma; 0 se a vez já passou. */
  const attacksLeft = (event) => {
    const p = attackProgress(catalog, state);
    if (!p?.done || !state.combat.used?.action || (session && !session.mine) || !attackByKey(catalog, event?.payload?.attackKey)) return 0;
    return Math.max(0, p.max - p.done);
  };

  /** O próximo ataque da mesma ação: a janela abre com a arma e o alvo já marcados. */
  const attackAgain = (event) => {
    if (event.payload.at?.length) setAim({ harm: event.payload.at.map((t) => t.key) });
    attackFromInventory(attackByKey(catalog, event.payload.attackKey), 'attack');
  };

  /** O que mais este golpe permite, com a salvaguarda de quem o levou (Stunning Strike). */
  const ridersOf = (event) => {
    const attack = attackByKey(catalog, event.payload?.attackKey);
    return hitRiders({ catalog, state, doc: play.doc, event, attack }).map((r) => ({ ...r, icon: attack.martialArts || attack.kind === 'unarmed' ? 'featFist' : 'sparkles' }));
  };

  /** Usa uma delas em quem levou o golpe, sem perguntar o alvo de novo. */
  const spendRider = (rider, at) => (rider.feature ? logFeature(rider.feature, null, at) : applyFeature(rider.action, rider.activity, { at }));

  const againSteps = (event, soft = false) => {
    const left = attacksLeft(event);
    return left ? [{ label: `Attack again (${left} left)`, icon: 'actAttack', soft, onClick: () => attackAgain(event) }] : [];
  };

  /** O próximo passo no cartão de um resultado: o dano de um ataque que o mestre não vai julgar. */
  const resultSteps = (event) => {
    const p = event.payload ?? {};
    if (event.kind === 'damageRoll') return againSteps(event);
    const held = event.kind === 'check' && /^Escape a Grapple/.test(event.label) && state.conditions?.grappled ? [{ label: 'I got free', onClick: () => setCondition('grappled', 0) }] : [];
    if (held.length) return held;
    const swing = event.kind === 'attack' && p.mastery?.id === 'graze' && !p.critical && !p.act ? [{ label: `${grazeText(p.mastery)}${event.rolls.isFumble ? '' : ', on a miss'}`, onClick: () => graze(event) }] : [];
    const again = state.inspiration && !event.rolls.isCritical ? rerollOptions(event, catalog, state).find((o) => o.id === 'heroic-inspiration') : null;
    const inspired = again ? [{ label: 'Use Heroic Inspiration', soft: true, onClick: () => record(rerollEvent({ event, catalog, option: again })) }] : [];
    if (p.act || event.rolls.isFumble) return [...swing, ...inspired];
    const spell = catalog.spells.flatMap((o) => o.spells).find((x) => x.key === p.attackKey);
    const strikes = event.kind === 'attack' && (spell ? !!spell.mechanics?.damage?.dice : attackByKey(catalog, p.attackKey)?.damage !== null);
    if (!strikes && !(event.kind === 'use' && p.only === 'attack')) return inspired;
    const heals = event.kind === 'use' && !(p.types ?? []).length;
    const direct = damageStep(event);
    const window = { label: `${heals ? 'Roll healing' : 'Roll damage'}${p.critical || p.near || event.rolls.isCritical ? ' (critical)' : ''}`, onClick: () => damageOf(event) };
    return [...(direct ? [{ ...direct, onClick: () => damageOf(event, false, true) }, { ...window, label: 'Options' }] : [window]), ...againSteps(event), ...(p.smite ? [{ label: 'Smite', onClick: () => castOnHit(attackByKey(catalog, p.attackKey)) }] : []), ...ridersOf(event).map((r) => ({ label: r.name, note: r.cost, icon: r.icon, soft: true, onClick: () => spendRider(r, null) })), ...swing, ...inspired];
  };

  /** O dano do Graze, depois de um erro. */
  const graze = (event) => {
    const attack = catalog.attacks.find((a) => a.key === String(event.payload.attackKey).replace('#offhand', ''));
    const e = attack && grazeEvent({ attack, mastery: event.payload.mastery });
    if (e) record(event.payload.at ? { ...e, payload: { ...e.payload, at: event.payload.at } } : e);
  };

  const nextTurn = () => record(nextTurnEvent({ state }));

  const endCombat = () => record(endCombatEvent({ state }));

  const slotInfo = Object.fromEntries(ECONOMY.map((slot) => [slot, slotChoices(slot, basicActions, catalog, state)]));
  const turnDone = !!state.combat?.used?.action && !slotInfo.action.available;
  const slotUsed = Object.fromEntries(ECONOMY.map((slot) => [slot, !slotInfo[slot].available]));

  /** Um botão de combate (ação, bônus, reação): o que aquele gasto paga, e faz. */
  /** O ataque a quem ele tocou na ordem: a janela do gasto, com o alvo já escolhido. */
  const attackRow = (row, now) => {
    setAim({ harm: [row.key] });
    pickSlot(now ? 'action' : 'reaction');
  };
  /** Usa uma reação de engine/reactionsNow; a que não tem botão na ficha mostra o texto e marca o gasto. */
  const doReaction = async ({ kind, name, key }) => {
    if (kind === 'spell') {
      const origin = catalog.spells.find((o) => key.startsWith(`${o.key}|`) && o.spells.some((s) => key === `${o.key}|${s.key}`));
      return castSpell(origin, origin.spells.find((s) => key === `${origin.key}|${s.key}`), 'reaction');
    }
    const action = catalog.actions.find((a) => a.activities?.some((x) => key === `${a.key}|${x.id}`));
    if (action) return applyFeature(action, action.activities.find((x) => key === `${action.key}|${x.id}`));
    const text = plainText(catalog.featureList.find((f) => f.name === name)?.entries ?? []);
    if (await confirm({ title: name, message: text, confirmLabel: 'Use it' })) record({ ...economyEvent({ state, cost: 'reaction', used: true }), label: name });
    return null;
  };
  const pickSlot = async (slot, now = []) => {
    const r = await askSlot({ slotLabel: SLOT_LABEL[slot], list: { ...turnList(slot, slotInfo[slot], actionCtx, catalog, state), now }, used: slotUsed[slot], catalog, state });
    if (!r) return;
    if (r.kind === 'now') await doReaction(r.now);
    else if (r.kind === 'basic') await takeAction(r.item);
    else if (r.kind === 'attack') await doAction(r.item, { kind: 'attack', cost: r.item.costs.find((c) => c.available) ?? r.item.costs[0], attack: r.attack, roll: r.roll });
    else if (r.kind === 'spell') await castSpell(r.origin, r.spell, slot);
    else if (r.kind === 'feature') await applyFeature(r.action, r.activity);
    else if (r.kind === 'readied') record(readiedReactionEvent({ state }));
    else if (r.kind === 'mark') record(economyEvent({ state, cost: slot, used: true }));
  };

  /**
   * A reação a um golpe, a um dano ou a uma magia: a única que serve sai direto; com mais de uma, elas abrem a lista. Usada, o `record` conta
   * qual; fechada sem usar, o cartão volta. O dano que já entrou na ficha vale de novo, com a defesa.
   */
  const react = async ({ react: moment, facts, on, ask: hurt }) => {
    const fit = (useSessionStore.getState().guest?.reacts ?? []).filter((r) => fits(r, moment, facts));
    const at = on?.key ?? facts?.key;
    if (at) setAim({ harm: [at] });
    if (fit.length === 1) await doReaction(fit[0]);
    else await pickSlot('reaction', fit.map((r) => ({ ...r, icon: r.kind === 'spell' ? 'stepSpells' : featureIcon(r.name, '') })));
    const used = !useSessionStore.getState().guest?.reacting;
    endReacting();
    if (!hurt || !used) return;
    if (!fit.some((r) => r.wards)) {
      setAsk(hurt.id);
      return;
    }
    const roll = hurt.what === 'save' ? playDocs.read(character.id).events.findLast((e) => e.payload?.asked?.id === hurt.id) : null;
    refulfil({ ask: hurt, characterId: character.id, catalog, record: play.record, total: roll && shownTotal(roll) });
  };
  useEffect(() => () => endReacting(), []);

  useEffect(() => {
    const eventOf = (id) => play.doc?.events.find((x) => x.id === id);
    setPeek({
      hit: ({ id, outcome, targets }) => {
        const event = eventOf(id);
        return { roll: event && outcome !== 'miss' ? damageStep(event, outcome === 'crit', targets.map((t) => t.key)) : null, again: event ? attacksLeft(event) : 0, riders: event && outcome !== 'miss' ? ridersOf(event) : [] };
      },
      ask: (ask) => straight(askedPlan(ask)),
    });
    return () => setPeek(null);
  });

  useEffect(() => {
    if (!todo || !play.state) return;
    setTodo(null);
    if (todo === 'smite') queueMicrotask(() => castOnHit(attackByKey(catalog, play.doc.events.slice(0, play.doc.cursor).findLast((e) => e.kind === 'attack')?.payload?.attackKey)));
    else if (todo === 'initiative') startCombat(false);
    else if (todo.react) queueMicrotask(() => react(todo));
    else if (todo.concentration) rollConcentration(todo.concentration);
    else if (todo.graze) {
      const e = play.doc.events.find((x) => x.id === todo.graze);
      if (e) graze(e);
    } else if (todo.damage) {
      const e = play.doc.events.find((x) => x.id === todo.damage.id);
      if (e) damageOf(e, todo.damage.critical, todo.damage.quick, todo.damage.at);
    } else if (todo.rider) {
      const e = play.doc.events.find((x) => x.id === todo.rider.id);
      const rider = e && ridersOf(e).find((r) => r.name === todo.rider.name);
      if (rider) spendRider(rider, todo.rider.at);
    } else if (todo.change) {
      const e = play.doc.events.find((x) => x.id === todo.change);
      if (e) changeRoll(e);
    } else if (todo.again) {
      const e = play.doc.events.find((x) => x.id === todo.again);
      if (e) attackAgain(e);
    }
  });

  /** Limpa o histórico depois de confirmar (o estado atual fica; o desfazer acaba). */
  const clearHistory = async (clearNews) => {
    const ok = await confirm({
      title: 'Clear the history?',
      message: 'Hit points, resources and everything else stay as they are now, but the actions so far can no longer be undone. Messages and pictures of the table stay.',
      confirmLabel: 'Clear',
      danger: true,
    });
    if (!ok) return;
    play.clear();
    clearNews();
  };

  const lastApplied = play.doc && play.doc.cursor > 0 ? play.doc.events[play.doc.cursor - 1] : null;
  const nextUndone = play.doc && play.doc.cursor < play.doc.events.length ? play.doc.events[play.doc.cursor] : null;

  const flare = lastApplied && !nextUndone && !rollShow ? flareOf(lastApplied) : null;
  const medals = [
    ...(state.concentration ? [{ id: 'concentration', label: `concentration on ${state.concentration.name}`, onEnd: endConcentration }] : []),
    ...conditionList(state).ids.map((id) => ({ id, label: id.replace(/^./, (c) => c.toUpperCase()), onEnd: () => setCondition(id, 0) })),
  ];
  const acEffects = (state.modifiers ?? []).filter((m) => Number(m.ac)).map((m) => ({ label: m.label, value: Number(m.ac) }));
  const warded = acEffects.some((e) => e.value > 0);
  const checks = catalog.checks;
  const testExtra = shownTestExtra(state, catalog);
  const wildLevel = state.form?.kind === 'wildShape' ? (character.classes ?? []).map((c) => wildShapeOf(db, c)).find(Boolean)?.level ?? 0 : 0;
  const formNote = !state.form ? '' : [
    formBlock ? `AC ${catalog.stats.ac}` : bestiary.loading ? 'Loading the form…' : 'Form not in the bestiary',
    state.form.spells ? null : "Can't cast spells",
    wildLevel ? `Up to ${Math.floor(wildLevel / 2)} hour${Math.floor(wildLevel / 2) === 1 ? '' : 's'}` : null,
    state.form.endsAtZeroTemp ? 'Ends when its temporary HP run out' : null,
    state.form.kind === 'wildShape' && INCAPACITATING.some((id) => state.conditions?.[id]) ? 'Incapacitated: Wild Shape ends' : null,
  ].filter(Boolean).join(' · ');
  const orderHead = <PanelHead back={<BackButton to="/" label="characters" />} sub={table ? guest.adventure : null} />;
  const orderTaps = { used: state.combat ? slotUsed : null, onCondition: conditionInfo, onAttack: attackRow };
  /** A ordem do combate, da mesa ou de quem joga sem ela, no lugar da tela. */
  const orderView = !fight ? null : table ? (
    phone ? <TableOrder guest={guest} as={OrderHud} {...orderTaps} />
      : <TableOrder guest={guest} as={OrderPanel} {...orderTaps} head={orderHead} />
  ) : (() => {
    const own = { rows: soloRows({ state, hp, art: { src: character.meta.portrait, icon: portraitIcon(character) } }), title: 'Your turn', news: lastLine(play.doc) };
    return phone ? <OrderHud {...own} /> : <OrderPanel {...own} head={orderHead} />;
  })();
  const undoBox = { onUndo: undo, onRedo: redo, canUndo: play.canUndo, canRedo: play.canRedo, last: lastApplied?.label, next: nextUndone?.label };
  const chat = {
    ...chatOf,
    doc: play.doc,
    undo: undoBox,
    onClear: clearHistory,
    focus: MINE,
    me: { name: character.meta.name, key: guest?.table?.you, id: character.id },
    look: guestLook(guest, { name: 'You', side: 'ally', art: { src: character.meta.portrait, icon: portraitIcon(character) } }),
    empty: 'Nothing rolled yet. Your rolls and actions show up here, and you can undo them.',
    cards: { onDamage: damageFromHistory, onConcentration: (dc) => rollConcentration(dc), concentrating: !!state.concentration, onSpell: spellRoll, onFeatureEffect: featureEffectFromHistory, onReroll: rerollFromHistory, onRead: readFromHistory, canRead: canReadHistory, live: historyLive },
  };

  return (
    <>
      {foldSlot && createPortal(
        <FoldedSheet
          src={character.meta.portrait}
          icon={portraitIcon(character)}
          hue={classHue(character)}
          seed={character.id}
          name={character.meta.name || 'Unnamed character'}
          sub={classSummary(character)}
          hp={hp}
          live
          onHp={openHp}
          ac={effectiveAc(catalog, state)}
          acRows={acRows(catalog.stats.acBreakdown, acEffects)}
          acEmpty="Equip armor or a shield in Build to change AC."
          ward={warded}
          status={medals}
          turn={!!session?.mine}
        />,
        foldSlot,
      )}
      {rest && (
        <RestScene
          kind={rest.kind}
          dice={rest.dice}
          face={{ key: character.id, src: character.meta.portrait, icon: portraitIcon(character), hue: classHue(character) }}
          onDone={() => {
            setRest(null);
            rest.done();
          }}
        />
      )}
      {lifeSlot && play.state && createPortal(
        <PortraitLife hp={hp} ward={warded} medals={medals} flare={flare} round={fight} feel />,
        lifeSlot,
      )}
      {levelSlot && createPortal(
        <div className={`${styles.restGroup} ${fight ? styles.restStack : ''}`} data-flip="slot-mode" data-flip-morph="">
          <button type="button" className={styles.restBtn} onClick={shortRest}>Short rest</button>
          <button type="button" className={styles.restBtn} onClick={longRest}>Long rest</button>
        </div>,
        levelSlot,
      )}

      {state.form && (
        <section className={styles.formCard} data-tour={TUT.PLAY_FORM}>
          <span className={styles.formTitle}>{state.form.label}</span>
          <span className={styles.formNote}>{formNote}</span>
          <RevertFormButton form={state.form} onClick={revertForm} />
        </section>
      )}

      <StatTop>
        <PlayTiles
          hp={hp}
          initiative={checks.initiative.bonus + fixedRollBonus(state, catalog, rollOf(catalog, { type: 'initiative' }))}
          combat={state.combat}
          ac={effectiveAc(catalog, state)}
          baseAc={catalog.stats.ac}
          acBreakdown={catalog.stats.acBreakdown ?? []}
          acEffects={acEffects}
          speed={effectiveSpeed(catalog, state)}
          baseSpeed={catalog.stats.speed}
          speeds={effectiveSpeeds(catalog, state)}
          reach={jump}
          moveLeft={movementLeft(state, effectiveSpeed(catalog, state))}
          onInitiative={rollInitiative}
          onHp={() => openHp()}
          onMove={() => moveFeet(false)}
          onDash={() => moveFeet(true)}
          dataTour={TUT.PLAY_STATS}
        />

        <AbilityCards abilities={checks.abilities.map((a) => ({ ...a, save: a.save + (testExtra.saves[a.ability] ?? 0) }))} onCheck={checkAbility} onSave={saveAbility} dataTour={TUT.PLAY_ABILITIES} />
      </StatTop>

      <div className={sheetPage.stack} data-flip="profs">
        <ProficienciesCard
          derived={{ ...derived, senses }}
          onSave={saveAbility}
          extra={testExtra}
          onSkill={(skill) => rollTest({ type: 'skill', id: skill }, `${SKILL_LABEL[skill] ?? skill} check`)}
          onTool={rollTool}
        />
      </div>
      <div className={styles.statusCard} data-tour={TUT.PLAY_CONDITIONS}>
        <StatusCard
          conditions={{
            conditions: state.conditions,
            concentration: state.concentration,
            combat: state.combat,
            inspiration: !!state.inspiration,
            onGiveInspiration: acts.mates.length ? giveInspiration : null,
            onInspiration: (v) => record(inspirationEvent({ state, catalog, value: v })),
            onAdd: addCondition,
            onSet: setCondition,
            stand: state.combat ? { feet: standCost, left: movementLeft(state, walkSpeed), onStand: standUp } : null,
            acts: bodyActs({ onPutOut: putOut, onBurn: burn, onChoke: () => setCondition('suffocation', (state.conditions?.suffocation ?? 0) + 1) }),
            onInfo: conditionInfo,
            noteOf: (id) => (state.until?.[id] ? untilText(state.until[id], acts.you) : null),
            onConcentrationSave: askConcentrationSave,
            onConcentrationEnd: endConcentration,
          }}
          effects={{ modifiers: state.modifiers, combat: state.combat, onAdd: addEffect, onAddCustom: () => addCustomEffect(), onRemove: removeEffect, onMove: state.combat ? moveMark : null }}
          places={places}
          onPlace={(name) => showPlace({ name, db })}
        />
      </div>

      {(hp.current === 0 && hp.max > 0) || hp.death.dead ? (
      <section className={styles.status} data-tour={TUT.PLAY_STATUS} data-flip="status" data-flip-scale="" data-flip-after="">
        {(hp.current === 0 && hp.max > 0) || hp.death.dead ? (
          <div className={hp.death.dead ? `${styles.deathCard} ${styles.deadCard}` : styles.deathCard}>
            <span className={styles.deathTitle}>{hp.death.dead ? 'Dead' : hp.death.stable ? 'Stable' : 'Dying'}</span>
            {hp.dying && (
              <>
                <span className={styles.pips} title="Successes">
                  {[0, 1, 2].map((i) => <span key={i} className={i < hp.death.success ? `${styles.pip} ${styles.pipOk}` : styles.pip} />)}
                </span>
                <span className={styles.pips} title="Failures">
                  {[0, 1, 2].map((i) => <span key={i} className={i < hp.death.failure ? `${styles.pip} ${styles.pipBad}` : styles.pip} />)}
                </span>
                <RollButton className={styles.rollBtn} title="Death saving throw" onRoll={rollDeathSave}>
                  <span className={styles.rollLabel}>Death save</span>
                  <Icon name="dice" />
                </RollButton>
              </>
            )}
            <span className={styles.deathHint}>{hp.death.dead ? 'Healing or the DM can bring you back.' : 'Any healing brings you back.'}</span>
          </div>
        ) : null}
      </section>
      ) : null}

      <TabBar
        className={sheetPage.tabBar}
        items={tabs.map((t) => ({ id: t, label: t, }))}
        active={activeTab}
        onChange={openTab}
        ariaLabel="Play sections"
        stick
        dock
        data-tour={TUT.PLAY_TABS}
        data-flip="tabs"
        data-flip-fade=""
      />

      <div ref={swipeRef} data-flip="panel-play" data-flip-after="" data-flip-out="">
        <div key={activeTab} className={`${sheetPage.panel} ${slideClass(tabDir)}`}>
          {activeTab === 'Actions' && <ActionsTab list={basicActions} state={state} onAct={takeAction} dataTour={TUT.PLAY_ROLLS} />}

          {activeTab === 'Features' && (
            <FeaturesTab catalog={catalog} state={state} onUse={applyFeature} onSpecial={special} onLog={logFeature} onSummon={summonFromFeature} onTransform={transformWildShape} onResource={adjustByHand} onPact={hasPactOfTheBlade(catalog) ? bondPactWeapon : null} onWeapon={useWeaponFeature} onReplicate={catalog.replicate ? replicateItems : null} onLearn={relearn} />
          )}

          {activeTab === 'Spells' && (
            <SpellsTab catalog={catalog} state={state} derived={derived} db={db} onCast={castSpell} onResource={adjustByHand} activeOf={(s) => isZoneSpell(s, catalog) && !!activeZone(state, s)} onUse={useZone} cast={lastApplied?.kind === 'cast' && !nextUndone ? { id: lastApplied.id, spellKey: lastApplied.payload?.spellKey } : null} />
          )}

          {activeTab === 'Summons' && (
            <SummonsTab
              views={summonViews}
              loading={bestiary.loading}
              onHp={summonHp}
              onAttack={(v, a) => summonRoll(v, a, 'attack')}
              onDamage={(v, a) => summonRoll(v, a, 'damage')}
              onDismiss={dismissSummon}
              onCondition={(group, m, name) => record(allyEvent({ ask: { ally: group.id, at: m.index, name: group.label, damage: 0, temp: 0, max: 0, on: [], off: [name] }, state }))}
              onLight={lightRoll}
              dataTour={TUT.PLAY_SUMMONS}
              lightKinds={lightKinds}
            />
          )}
          {activeTab === 'Inventory' && (
            <InventoryTab
              catalog={catalog}
              state={state}
              character={character}
              derived={derived}
              inventory={derived.inventory}
              db={db}
              onUse={consumeItem}
              onGive={acts.mates.length ? giveItem : undefined}
              onCharge={(r) => spendCharge(r)}
              onAttack={attackFromInventory}
              onResource={adjustByHand}
            />
          )}
          {activeTab === 'Story' && <StoryTab character={character} where={campaign} onIdentity={saveIdentity} onBuild={onBuild} />}
        </div>
      </div>

      {wide && sideSlot && createPortal(
        <div className={styles.sideContent} data-tour={TUT.PLAY_HISTORY}>
          <ChatPanel {...chat} />
        </div>,
        sideSlot,
      )}

      <TurnSweep round={state.combat?.round ?? null} session={session} />

      <CombatBar
        place={fight ? 'fight' : 'sheet'}
        onHistory={wide ? null : openLog}
        chat={chatOf}
        scenery={<PlayerScenery characterId={character.id} />}
        undo={undoBox}
        turn={fight && state.combat ? { round: session?.round ?? state.combat.round, ready: turnDone, onNextTurn: nextTurn, onEndCombat: endCombat } : null}
        session={session}
        quiet={!fight}
        historyTour={TUT.PLAY_HISTORY}
        turnTour={TUT.PLAY_TURN_POD}
      />
      {!wide && historyOpen && <ChatDrawer {...chat} onClose={() => setHistoryOpen(false)} />}
      {fight && createPortal(orderView, phone ? hudSlot : orderSlot)}
      <Reshape at={fight} root={() => document.querySelector('[data-reshape]')} />
      {fight && state.combat && <SpendPod slots={spendSlots(slotUsed)} round={state.combat.round} onPick={pickSlot} tour={TUT.PLAY_COMBAT} />}

      {picker === 'condition' && (
        <SelectorPanel
          entity={conditionEntity}
          db={db}
          currentId={null}
          heading="Add a condition"
          hint="Conditions, statuses like Concentration, and diseases."
          exclude={(c) => c.name !== 'Concentration' && !!state.conditions?.[conditionId(c.name)]}
          onSelect={pickCondition}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === 'pact' && (
        <SelectorPanel
          entity={weaponEntity}
          db={db}
          currentId={null}
          heading="Pact of the Blade: conjure a weapon"
          hint="Simple or Martial Melee weapons; with Improved Pact Weapon, also bows and crossbows."
          exclude={(w) => !pactChoices(db, baseCatalog).conjure.some((c) => c.name === w.name)}
          onSelect={conjurePactWeapon}
          onClose={() => setPicker(null)}
        />
      )}
      {learning && <RestLearnPanel rule={learning.rule} now={learning.now} character={character} derived={sheet} db={db} onDone={learning.resolve} />}
      {picker === 'form' && (
        <SelectorPanel
          entity={formPick?.summon || formPick?.rule?.types?.join() === 'beast' ? beastFormEntity : creatureEntity}
          db={beastDb}
          currentId={null}
          heading={formPick?.summon ? `${formPick.summon.spell.name}: choose the creature` : `${formPick?.rule?.label ?? 'Form'}: choose the form`}
          hint={bestiary.loading ? 'Loading the creatures…' : formPick?.summon ? undefined : 'Forms the spell allows at your level.'}
          exclude={(m) => (formPick?.summon
            ? !formPick.summon.creatures.some((c) => c.name === m.name && c.source === m.source)
            : !formEligible(m, formPick?.rule, { level: baseCatalog.stats.level }))}
          onSelect={pickForm}
          onClose={() => { setPicker(null); setFormPick(null); formPick?.resolve?.(null); }}
        />
      )}
      {picker === 'effect' && (
        <SelectorPanel
          entity={effectSourceEntity}
          db={db}
          currentId={null}
          heading="What caused the effect?"
          hint="Find the spell or feature someone used on you. Automatic ones turn on by themselves; the rest open a custom effect with the name filled in."
          onSelect={pickEffectSource}
          onClose={() => setPicker(null)}
        />
      )}

      {rollShow?.kind === 'd20' && <D20Overlay key={rollShow.event.id} show={rollShow.show} onDone={closeRoll} />}
      {rollShow?.kind === 'tray' && <DiceTrayOverlay key={rollShow.event.id} show={rollShow.show} onDone={closeRoll} />}

      {desk.result && (
        <RollResult
          key={`${desk.result.id}|${desk.result.payload?.edited ? desk.result.rolls.total : ''}`}
          event={desk.result}
          steps={resultSteps(desk.result)}
          onAdjust={adjust}
          onChange={canEditRoll(desk.result) ? () => changeRoll(desk.result) : null}
          onUndo={lastApplied?.id === desk.result.id ? undo : null}
          onClose={desk.hush}
        />
      )}
      {toast && !dialogOpen && !noticed && (
        <button key={toast.id} ref={clearSpot} type="button" className={`${styles.toast} motion-pop`} onClick={() => { setToast(null); if (!wide) setHistoryOpen(true); }}>
          <span className={styles.toastLabel}>{toast.label}</span>
          <span className={styles.toastTotal}>{toastNumber(toast)}</span>
          {(toast.rolls?.isCritical || toast.payload?.critical) && (
            <Tag tone="success">{['attack', 'damageRoll', 'use'].includes(toast.kind) ? 'Critical' : 'Natural 20'}</Tag>
          )}
          {toast.rolls?.isFumble && <Tag tone="danger">Natural 1</Tag>}
        </button>
      )}
    </>
  );
}
