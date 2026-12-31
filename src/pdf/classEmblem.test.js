// =============================================================================
// classEmblem.test: toda classe do app tem emblema e autor
// =============================================================================
// O QUE FAZ
//   Percorre os ícones de classe do app: um desenho novo ou trocado sem o crédito certo na ficha PDF cai aqui.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { ICONS } from '../components/common/iconsData';
import { emblemCredit, emblemOf } from './classEmblem';

const CLASSES = ['artificer', 'barbarian', 'bard', 'cleric', 'druid', 'fighter', 'monk', 'paladin', 'ranger', 'rogue', 'sorcerer', 'warlock', 'wizard'];

describe('classEmblem', () => {
  it.each(CLASSES)('%s tem desenho e autor', (id) => {
    const icon = ICONS[`class${id[0].toUpperCase()}${id.slice(1)}`];
    expect(emblemOf(id).viewBox).toBe(icon.viewBox);
    expect(icon.body.match(/ d="/g)).toHaveLength(1);
    expect(emblemCredit([id])).toMatch(/^Class emblem by .+, game-icons\.net, CC BY 3\.0$/);
  });
  it('junta os autores da multiclasse e ignora a classe sem desenho', () => {
    expect(emblemCredit(['wizard', 'bard', 'druid'])).toBe('Class emblem by Delapouite and Lorc, game-icons.net, CC BY 3.0');
    expect(emblemOf('homebrew')).toBeNull();
    expect(emblemCredit(['homebrew'])).toBe('');
  });
});
