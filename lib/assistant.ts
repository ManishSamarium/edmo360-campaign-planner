import { types, programs, zones } from "./domain";
export function extract(message: string, now = new Date()) {
  const raw = message.toLowerCase();
  const values: Record<string, string> = {};
  for (const [name, list] of Object.entries({
    type: types,
    program: programs,
    zone: zones,
  })) {
    const match = list.find((s) => raw.includes(s.toLowerCase()));
    if (match) values[name] = match;
  }
  const amount = raw.match(/\$([\d,]+)/),
    goal = raw.match(/(\d+) registrations/),
    time = raw.match(/\b([01]\d|2[0-3]):[0-5]\d\b/);
  if (amount) values.budget = amount[1].replaceAll(",", "");
  if (goal) values.goal = goal[1];
  if (time) values.time = time[0];
  const audience = message.match(/audience\s*[:=]\s*([^;\n]+)/i);
  if (audience) values.audience = audience[1];
  const date = raw.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})\b(?:,? (\d{4}))?/,
  );
  if (date) {
    const month =
      "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(date[1]) + 1;
    const md = String(month).padStart(2, "0") + "-" + date[2].padStart(2, "0");
    const year =
      now.getFullYear() +
      Number(
        month < now.getMonth() + 1 ||
          (month === now.getMonth() + 1 && Number(date[2]) < now.getDate()),
      );
    values.date = (date[3] || year) + "-" + md;
  }
  if (values.program && values.type)
    values.title = values.program + " " + values.type;
  return values;
}
