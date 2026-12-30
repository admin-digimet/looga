// A local selection is not a reservation. Never restore a price or payment state.
export type Choice = {
  ticket: string;
  quantity: number;
  owner: string | null;
  at: number;
  resume: boolean;
};
const key = (id: string) => 'looga.choice.' + id;
export function readChoice(id: string, user: string | null): Choice | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(key(id)) || 'null');
    if (
      !c ||
      typeof c.ticket !== 'string' ||
      !Number.isInteger(c.quantity) ||
      c.quantity < 1 ||
      c.quantity > 10 ||
      !Number.isFinite(c.at) ||
      Date.now() - c.at > 1800000 ||
      c.at > Date.now() ||
      (c.owner !== user && !(c.owner === null && c.resume === true))
    )
      return null;
    return c;
  } catch {
    return null;
  }
}
export function saveChoice(id: string, c: Choice | null) {
  try {
    if (c) sessionStorage.setItem(key(id), JSON.stringify(c));
    else sessionStorage.removeItem(key(id));
  } catch {}
}
