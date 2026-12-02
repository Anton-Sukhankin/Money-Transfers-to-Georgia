import { banks, options, validate } from './model.mjs';

export function readParameters(query) {
  const params = { budget: query.get('budget'), bank: query.get('bank'), conditions: query.getAll('condition') };
  if (validate(params) || !banks.some(bank => bank.id === params.bank) ||
      params.conditions.some(id => !options.some(option => option.id === id))) return null;
  return params;
}

export function parameterQuery(params) {
  const query = new URLSearchParams({ bank: params.bank, budget: params.budget });
  for (const id of params.conditions) query.append('condition', id);
  return query;
}
