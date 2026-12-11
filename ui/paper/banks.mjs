import { banks } from '../../shared/banks.mjs';

const bankMarks = {
  bog: new URL('./bank-marks/bog.svg', import.meta.url).href,
  tbc: new URL('./bank-marks/tbc.svg', import.meta.url).href,
  credo: new URL('./bank-marks/credo.png', import.meta.url).href,
  liberty: new URL('./bank-marks/liberty.png', import.meta.url).href,
  basis: new URL('./bank-marks/basis.svg', import.meta.url).href,
};

// Names and vector marks from the Paper sender picker. These are design examples.
export const senders = [
  ['alfa', 'Альфа-Банк'], ['vtb', 'ВТБ'], ['gazprom', 'Газпромбанк'],
  ['mkb', 'Московский кредитный банк'], ['psb', 'ПСБ'], ['raiffeisen', 'Райффайзенбанк'],
  ['rosselkhoz', 'Россельхозбанк'], ['sber', 'СберБанк'], ['sovcom', 'Совкомбанк'], ['tbank', 'Т-Банк'],
].map(([id, label]) => ({ id, label, mark: new URL(`./bank-marks/${id}.svg`, import.meta.url).href }));

export const recipients = banks.map(bank => ({ ...bank, mark: bankMarks[bank.id] }));
