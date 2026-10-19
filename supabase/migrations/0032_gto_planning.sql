-- SSB Academy — GTO digital practice: Group Planning Exercise (PRD §11.3, FR-GTO-01/02).
-- Run AFTER 0031.
--
--  * A 'gpe' bank of planning scenarios (situation, a text map, resources,
--    the time, several simultaneous problems), editable in Practice Banks.
--  * A submitted GPE (practice_attempts, bank 'gpe', mode 'test') holds the
--    student's individual written plan; it is queued for AI feedback with the
--    'gto-gpe' v1 rubric, shares the daily practice-feedback cap, and
--    notifies the student. (Group discussion of the plan with AI-simulated
--    participants, FR-GTO-03, is a later task.)
--  * The functions below are 0031's versions, extended — never older ones.

insert into public.practice_banks (slug, title, item_kind) values ('gpe', 'Group Planning Exercise scenarios', 'response');

insert into public.practice_items (bank_slug, key, position, prompt) values
  ('gpe', 'gpe-1', 1, $scenario$Flood at Ramnagar

You are 8 students on a nature camp near Ramnagar village. It is 10:00. The camp is on high ground 2 km north of the village. A metalled road runs from the camp south through the village to the district hospital at Sitapur, 18 km further south. A river flows west to east just south of the village; the only road bridge is 1 km east of the village. You have a jeep (seats 6, 40 km/h on the road), two bicycles (15 km/h), a first-aid box, 30 m of rope and two mobile phones with weak signal near the camp and good signal in the village.

Heavy rain overnight has flooded the low-lying part of the village. At 10:00 you learn that:
1. A family of four, including an elderly man, is stranded on the roof of a hut on the riverbank, 300 m west of the village; the water is rising slowly.
2. A camp member has fallen on the slope and appears to have a broken ankle; she is in pain but conscious.
3. Villagers say the bridge is cracked and a school bus is due to cross it at 10:45.
4. The village phone line is down and the police post at Sitapur does not yet know of the flood.

Write your plan: what each of you does, in what order, with timings and the resources used.$scenario$),
  ('gpe', 'gpe-2', 2, $scenario$Forest fire on the trek route

You are 7 trekkers camped at Pine Ridge, 6 km by forest track west of Kalimath village. It is 14:30. From Kalimath a motorable road runs 25 km east to the town of Rudrapur (hospital, fire station, police). A stream crosses the track 2 km from your camp; it is knee-deep. You have a tractor borrowed from a farmer at the camp (20 km/h on the track, 30 km/h on the road), one motorcycle (40 km/h), 4 water containers, 2 spades, a first-aid kit and one mobile phone that only works on the ridge top, 500 m above the camp (20 minutes' climb).

At 14:30:
1. A forest fire has started 3 km south of the camp; the wind is pushing it slowly north towards the track.
2. A shepherd tells you his 10-year-old son went to collect firewood near the fire and has not returned.
3. One trekker has a high fever and has been vomiting since morning.
4. You saw two men cutting down protected trees 1 km west of the camp and loading them onto a mule; they left towards the village an hour ago.

Write your plan with roles, order, timings and resources.$scenario$),
  ('gpe', 'gpe-3', 3, $scenario$Railway line at Daulatpur

You are 9 students on an NCC cycling expedition, resting at a roadside dhaba at 16:00. The dhaba is on a highway 4 km south of Daulatpur station. A single railway line runs parallel to the highway, 1 km to the east. Daulatpur has a station master's office, a police chowki and a primary health centre. You have 9 bicycles (15 km/h), a trailer cart, a first-aid kit, a torch, 20 m of rope and two mobile phones with good signal.

At 16:00:
1. A villager reports two men loosening fish-plates on the railway line 2 km north-east of the dhaba; a passenger train passes that spot at 16:40.
2. A car has overturned on the highway 500 m south of the dhaba; the driver is unconscious and a child passenger is crying but appears unhurt.
3. The dhaba owner's cooking-gas cylinder is leaking in his kitchen; no one is inside.
4. Your group must reach the night halt at Daulatpur school by 18:30, before the gates close.

Write your plan with roles, order, timings and resources.$scenario$),
  ('gpe', 'gpe-4', 4, $scenario$Dam alert at Bhimpur

You are 6 students helping at a rural health camp in Bhimpur. It is 09:00. Bhimpur lies on the west bank of a river; a dam is 12 km upstream to the north. A road follows the river from the dam through Bhimpur to Karanpur town, 20 km south. A footbridge crosses to the hamlet of Nayagaon on the east bank, 1 km south of the camp. You have an ambulance van with driver (50 km/h), a motorcycle, a public-address loudspeaker, a first-aid kit and mobile phones with good signal.

At 09:00:
1. The dam authority announces it will open the gates at 11:00; low-lying parts of both banks, including Nayagaon (about 60 people), must be cleared by then.
2. A pregnant woman at the camp has gone into labour; the nearest maternity ward is at Karanpur.
3. Children from the Nayagaon school are on a picnic on a sandbank in the river, 2 km north of Bhimpur.
4. A truck carrying medicines for the camp has broken down 8 km north on the river road.

Write your plan with roles, order, timings and resources.$scenario$),
  ('gpe', 'gpe-5', 5, $scenario$Earthquake at a hill school

You are 8 students visiting a residential school in the hill town of Devgarh for a sports meet. It is 06:30. A mild earthquake has just struck. The school is 3 km by road above the town market; the town has a hospital and a police station. The only road down has a landslide 1 km below the school that has blocked vehicles; people can climb over it on foot. You have the school's minibus (stuck above the landslide), a pickup truck parked below the landslide at the market, stretchers, a first-aid room, ropes, and phones with intermittent signal.

At 06:30:
1. Part of the junior hostel wall has collapsed; two children are trapped under light debris and are calling out.
2. The kitchen's gas supply may be damaged; there is a smell of gas.
3. The school warden has a head injury and is confused.
4. About 120 students are gathering in the open ground, frightened, and parents are calling the school.

Write your plan with roles, order, timings and resources.$scenario$),
  ('gpe', 'gpe-6', 6, $scenario$Highway accident and a missing hiker

You are 7 students returning from a camp in a hired minibus (with driver) on a mountain highway. It is 17:15 and it will be dark by 18:30. You are at the Tilak Bend viewpoint. Shivpur village, with a police post and a clinic, is 6 km ahead; the district hospital at Rampur is 30 km beyond Shivpur. You have the minibus, a first-aid kit, two torches, 25 m of rope, blankets and phones that work only at the viewpoint.

At 17:15:
1. A jeep has gone off the road 200 m before the viewpoint and is lying 15 m down the slope; two people are inside, one bleeding heavily.
2. A member of your own group, who went to photograph a waterfall on a trail 1 km away, has not come back and is not answering his phone.
3. A truck coming the other way says a rockfall has partly blocked the road 3 km ahead, before Shivpur; small vehicles can pass with care.
4. Your minibus driver says the fuel will last only about 40 km.

Write your plan with roles, order, timings and resources.$scenario$);

create or replace function public.enqueue_lecturette_feedback()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  items jsonb;
begin
  if new.mode <> 'test' or new.bank_slug not in ('lecturette', 'gpe') then
    return new;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('prompt', i.prompt, 'response', coalesce(a.value->>'response', ''))), '[]'::jsonb)
  into items
  from jsonb_array_elements(new.answers) a
  join public.practice_items i on i.id::text = a.value->>'itemId';
  if not exists (select 1 from jsonb_array_elements(items) x where char_length(btrim(x->>'response')) >= 20) then
    return new;
  end if;
  perform public.enqueue_ai_evaluation('practice_attempt', new.id, new.student_id,
    case new.bank_slug when 'gpe' then 'gto-gpe' else 'lecturette' end, 1,
    jsonb_build_object('items', items, 'context', jsonb_build_object('test', new.bank_slug)));
  return new;
end;
$$;

create or replace function public.notify_ai_feedback()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.subject_type = 'practice_attempt' and new.rubric_id like 'psychology-%' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your practice feedback is ready',
      upper(replace(new.rubric_id, 'psychology-', '')) || ' practice', '/student/practice/psychology/results/' || new.subject_id, new.id);
  elsif new.subject_type = 'practice_attempt' and new.rubric_id = 'lecturette' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your Lecturette feedback is ready',
      'Lecturette practice', '/student/practice/lecturette/results/' || new.subject_id, new.id);
  elsif new.subject_type = 'practice_attempt' and new.rubric_id = 'gto-gpe' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your planning exercise feedback is ready',
      'Group Planning Exercise', '/student/practice/gto/gpe/results/' || new.subject_id, new.id);
  elsif new.subject_type = 'interview_session' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your interview feedback is ready',
      'AI interview practice', '/student/practice/interview/ai/' || new.subject_id, new.id);
  elsif new.subject_type = 'diagnostic_attempt' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your diagnostic feedback is ready',
      'Starting-point diagnostic', '/student/diagnostic/' || new.subject_id, new.id);
  end if;
  return new;
end;
$$;

create or replace function public.cap_psychology_evaluations()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.kind = 'evaluation' and (new.rubric_id like 'psychology-%' or new.rubric_id in ('lecturette', 'gto-gpe'))
     and (select count(*) from public.ai_jobs where student_id = new.student_id and kind = 'evaluation' and (rubric_id like 'psychology-%' or rubric_id in ('lecturette', 'gto-gpe')) and created_at > now() - interval '24 hours') >= 20 then
    return null;
  end if;
  return new;
end;
$$;
