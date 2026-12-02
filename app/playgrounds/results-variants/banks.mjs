import { banks } from '../../../shared/banks.mjs';
import { bankMarks } from '../results/tbc-example.mjs';

// Names and vector marks from the Paper sender picker. These are design examples.
export const senders = [
  ['alfa', 'Альфа-Банк'], ['vtb', 'ВТБ'], ['gazprom', 'Газпромбанк'],
  ['mkb', 'Московский кредитный банк'], ['psb', 'ПСБ'], ['raiffeisen', 'Райффайзенбанк'],
  ['rosselkhoz', 'Россельхозбанк'], ['sber', 'СберБанк'], ['sovcom', 'Совкомбанк'], ['tbank', 'Т-Банк'],
].map(([id, label]) => ({ id, label, mark: new URL(`./bank-marks/${id}.svg`, import.meta.url).href }));

export const recipients = banks.map(bank => ({ ...bank, mark: bankMarks[bank.id] }));
