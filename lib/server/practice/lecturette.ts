// Deals the four Lecturette chits for one practice run, from the active
// topics in the 'lecturette' bank (editable in Practice Banks).

import { drawTopics, type Topic } from "@/lib/practice/lecturette";
import { getBank } from "@/lib/server/practice/service";
import type { ServiceResult } from "@/lib/server/users/service";

export async function dealLecturetteTopics(): Promise<ServiceResult<Topic[]>> {
  const bank = await getBank("lecturette", { forTest: true });
  if (!bank.ok || !bank.data) return bank as ServiceResult<never>;
  const topics = bank.data.items.map((i) => ({ key: i.id, prompt: i.prompt }));
  return { ok: true, data: drawTopics(topics) };
}
