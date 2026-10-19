// GPE scenarios for practice, from the active items of the 'gpe' bank. The
// first line of each item is its title; the rest is the situation.

import type { GpeScenario } from "@/lib/practice/gto";
import { getBank } from "@/lib/server/practice/service";
import type { ServiceResult } from "@/lib/server/users/service";

export function splitScenario(key: string, prompt: string): GpeScenario {
  const [first, ...rest] = prompt.split("\n");
  const body = rest.join("\n").trim();
  return body ? { key, title: first.trim(), body } : { key, title: "Planning situation", body: prompt.trim() };
}

export async function getGpeScenarios(): Promise<ServiceResult<GpeScenario[]>> {
  const bank = await getBank("gpe", { forTest: true });
  if (!bank.ok || !bank.data) return bank as ServiceResult<never>;
  return { ok: true, data: bank.data.items.map((i) => splitScenario(i.id, i.prompt)) };
}
