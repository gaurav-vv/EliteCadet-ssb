#!/usr/bin/env python3
"""Generate the EliteCadet weekly-contest OIR questions (T121) and check every answer.

Every question is written for EliteCadet; nothing is copied from another site, book or board.
All of them are computed (series, codes, clocks, dates, directions, ranking, arithmetic), so the
script works out each answer itself and builds the wrong options around it. It refuses to run if a
question repeats, or repeats one from the problem set (generate_oir_problems.py), or asks for the
same coded word as another question with only the example word changed.

Contests take 20 questions each, in order: 7 easy, then 9 medium, then 4 hard. The seed covers
CONTESTS weeks (12, about three months; audit 2026-12-24 item 26). It is built in rounds: the first
round is the original 3 weeks, unchanged (ct-001 … ct-060), and each later round only adds
questions after them, so adding weeks never rewrites a question that may already be in use. The
output is the INSERT block for supabase/migrations/0047_weekly_contest.sql.

Usage:
  python3 -I scripts/content/generate_oir_contest.py > /tmp/contest.sql
"""

import datetime
import importlib.util
import json
import math
import os
import random
import string
import sys

BANK = "oir-contest"
CONTESTS = 12
# Weeks generated in each round. Never change an earlier round: append a new one instead.
ROUNDS = [3, 9]
MIX = {"easy": 7, "medium": 9, "hard": 4}
UP = string.ascii_uppercase
rng = random.Random(20261223)


def L(i):
    return UP[(i - 1) % 26]


def pos(ch):
    return UP.index(ch) + 1


def shift(word, n):
    return "".join(L(pos(c) + n) for c in word)


def nth(n):
    """1st, 2nd, 3rd, 4th, 11th, 21st …"""
    suffix = "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def plural(n, word):
    return f"{n} {word}" if n == 1 else f"{n} {word}s"


def seq(terms):
    return ", ".join(str(t) for t in terms)


def q(prompt, answer, candidates, tags, topic, steps, asks=None):
    """A question: the answer plus the first three distinct wrong options from candidates.

    asks: what the question really asks, when two different prompts can ask the same thing (a code
    question gives a different example word but asks for the same word in the same code). Defaults
    to the prompt. Two questions with the same asks never both go in.
    """
    answer = str(answer)
    wrong = []
    for c in candidates:
        c = str(c)
        if c != answer and c not in wrong:
            wrong.append(c)
        if len(wrong) == 3:
            break
    assert len(wrong) == 3, ("not enough distinct options", prompt, answer, candidates)
    return {"prompt": prompt, "answer": answer, "wrong": wrong, "tags": tags, "topic": topic, "steps": steps, "asks": asks or prompt}


NS, NS_T = ["number-series"], "Number series: find the rule that links each term to the next"
LS, LS_T = ["letter-series"], "Letter series: use letter positions (A=1 … Z=26) to find the step"
CD, CD_T = ["coding-decoding"], "Coding-decoding: work out how each letter changes, then apply it"
RO, RO_T = ["ranking-order"], "Ranking: positions from both ends overlap by one person"
AT, AT_T = ["alphabet-test"], "Alphabet test: count letter positions carefully"
DS, DS_T = ["direction-sense"], "Direction sense: track the moves on a simple grid"
CC, CC_T = ["calendar-clock"], "Calendar and clock: count days and angles step by step"
AR, AR_T = ["arithmetic"], "Arithmetic reasoning: write the relation, then solve"

WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
WORDS = ["RIFLE", "SALUTE", "BADGE", "CAMP", "DRILL", "MEDAL", "RANK", "FLAG", "MARCH", "PARADE", "TROOP", "RADAR", "CADET", "SQUAD", "HONOUR"]


# ---------------------------------------------------------------- easy
def e_ap():
    a, d = rng.randint(3, 25), rng.randint(3, 13)
    t = [a + d * i for i in range(5)]
    ans = t[4]
    return q(f"What comes next in the series? {seq(t[:4])}, ?", ans, [ans + 1, ans - 1, ans + d, ans - 2], NS, NS_T,
             [f"Each term is {d} more than the one before.", f"{t[3]} + {d} = {ans}."])


def e_geo():
    a, r = rng.randint(2, 6), rng.choice([2, 3])
    t = [a * r ** i for i in range(5)]
    ans = t[4]
    return q(f"What comes next in the series? {seq(t[:4])}, ?", ans, [t[3] + (t[3] - t[2]), ans + r, ans - r, ans * r], NS, NS_T,
             [f"Each term is {r} times the one before.", f"{t[3]} × {r} = {ans}."])


def e_rank():
    top, bottom = rng.randint(6, 22), rng.randint(6, 22)
    ans = top + bottom - 1
    return q(f"In a row of cadets, Arjun is {nth(top)} from the front and {nth(bottom)} from the back. How many cadets are in the row?",
             ans, [ans + 1, ans - 1, ans + 2], RO, RO_T,
             [f"Count Arjun once: {top} + {bottom} − 1.", f"That is {ans} cadets."])


def e_between():
    x = rng.randint(2, 15)
    y = x + rng.randint(4, 10)
    ans = y - x - 1
    return q(f"How many letters are there between {L(x)} and {L(y)} in the English alphabet?", ans, [ans + 1, ans - 1, ans + 2], AT, AT_T,
             [f"{L(x)} is {nth(x)} and {L(y)} is {nth(y)}.", f"Letters strictly between: {y} − {x} − 1 = {ans}."])


def e_letters():
    s, step = rng.randint(1, 8), rng.randint(2, 4)
    t = [L(s + step * i) for i in range(5)]
    ans = t[4]
    p = s + step * 4
    return q(f"What comes next in the series? {seq(t[:4])}, ?", ans, [L(p + 1), L(p - 1), L(p + step)], LS, LS_T,
             [f"Each letter moves {step} places forward.", f"{t[3]} + {step} = {ans}."])


def e_percent():
    p = rng.choice([10, 20, 25, 50, 75])
    n = rng.choice([40, 80, 120, 160, 200, 240, 360, 480])
    ans = p * n // 100
    assert p * n % 100 == 0
    return q(f"What is {p}% of {n}?", ans, [ans + 10, ans - 10, ans * 2, ans + 5, ans + 20], AR, AR_T,
             [f"{p}% means {p} out of every 100.", f"{n} × {p} ÷ 100 = {ans}."])


def e_backwards():
    k = rng.randint(3, 12)
    ans = L(27 - k)
    return q(f"If the English alphabet is written backwards, which letter is {nth(k)} from the left?", ans, [L(27 - k + 1), L(27 - k - 1), L(k)], AT, AT_T,
             [f"Backwards, the {nth(k)} letter from the left is the {nth(k)} from the end of A–Z.", f"That is letter number 27 − {k} = {27 - k}: {ans}."])


# ---------------------------------------------------------------- medium
def m_gaps():
    a, g, inc = rng.randint(2, 12), rng.randint(1, 4), rng.randint(1, 3)
    t = [a]
    for i in range(5):
        t.append(t[-1] + g + inc * i)
    ans = t[5]
    last_gap = g + inc * 4
    return q(f"What comes next in the series? {seq(t[:5])}, ?", ans, [ans + inc, ans - inc, ans + 1, ans - 1, ans + 2, ans - 2], NS, NS_T,
             [f"The gaps are {seq([g + inc * i for i in range(4)])}: each grows by {inc}.", f"Next gap is {last_gap}: {t[4]} + {last_gap} = {ans}."])


def clock_angle(h, m):
    a = abs(30 * h - 5.5 * m)
    return min(a, 360 - a)


def m_clock():
    h, m = rng.randint(1, 11), rng.choice([0, 30])
    ans = clock_angle(h, m)
    assert ans == int(ans)
    ans = int(ans)
    return q(f"What is the smaller angle between the hour and minute hands of a clock at {h}:{m:02d}?", f"{ans}°",
             [f"{ans + 15}°", f"{abs(ans - 15)}°", f"{360 - ans}°", f"{ans + 30}°"], CC, CC_T,
             ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.",
              f"|30 × {h} − 5.5 × {m}| = {abs(30 * h - 5.5 * m):g}°; the smaller angle is {ans}°."])


def m_calendar():
    month = rng.randint(1, 12)
    d1 = rng.randint(1, 9)
    gap = rng.choice([g for g in range(10, 20) if g % 7])  # a whole number of weeks would make it trivial
    a = datetime.date(2027, month, d1)
    b = a + datetime.timedelta(days=gap)
    assert b.month == month
    wa, wb = WEEKDAYS[a.weekday()], WEEKDAYS[b.weekday()]
    return q(f"{d1} {MONTHS[month - 1]} 2027 is a {wa}. What day of the week is {b.day} {MONTHS[month - 1]} 2027?", wb,
             [WEEKDAYS[(b.weekday() + 1) % 7], WEEKDAYS[(b.weekday() - 1) % 7], WEEKDAYS[(b.weekday() + 2) % 7]], CC, CC_T,
             [f"{b.day} − {d1} = {gap} days later; {gap} = {plural(gap // 7, 'week')} and {plural(gap % 7, 'day')}.", f"{plural(gap % 7, 'day')} after {wa} is {wb}."])


def m_code():
    n = rng.choice([1, 2, 3, -1, -2])
    w1, w2 = rng.sample(WORDS, 2)
    ans = shift(w2, n)
    sign = f"{n} forward" if n > 0 else f"{-n} back"
    return q(f"In a code, {w1} is written as {shift(w1, n)}. How is {w2} written in that code?", ans,
             [shift(w2, n + 1), shift(w2, n - 1), shift(w2, n)[::-1], shift(w2, -n)], CD, CD_T,
             [f"Each letter of {w1} moves {sign} in the alphabet.", f"Moving each letter of {w2} the same way gives {ans}."],
             asks=("code", w2, ans))


TRIPLES = [(3, 4, 5), (6, 8, 10), (5, 12, 13), (9, 12, 15), (8, 15, 17), (12, 16, 20)]


def m_distance():
    a, b, c = rng.choice(TRIPLES)
    extra = rng.randint(2, 6)
    north = a + extra
    return q(f"Kabir walks {north} km north, then {b} km east, then {extra} km south. How far is he from where he started, in a straight line?",
             f"{c} km", [f"{a + b} km", f"{north + b + extra} km", f"{c + 1} km", f"{b} km"], DS, DS_T,
             [f"North–south: {north} − {extra} = {a} km north. East: {b} km.", f"Distance = √({a}² + {b}²) = {c} km."])


def m_average():
    avg = rng.randint(12, 30)
    x = rng.randint(4, 40)
    total = 5 * avg
    while (total - x) % 4:
        x += 1
    ans = (total - x) // 4
    return q(f"The average of five numbers is {avg}. If the number {x} is removed, what is the average of the other four?", ans,
             [ans + 1, ans - 1, avg, ans + 2], AR, AR_T,
             [f"Sum of five = 5 × {avg} = {total}.", f"Remove {x}: {total - x}; divide by 4 = {ans}."])


def m_ages():
    b = rng.randint(8, 25)
    k = rng.randint(3, 12)
    s = 2 * b + k
    return q(f"Meera is {k} years older than Ravi. Their ages add up to {s}. How old is Ravi?", b, [b + k, b + 1, b - 1, s // 2], AR, AR_T,
             [f"Ravi = r, Meera = r + {k}; so 2r + {k} = {s}.", f"r = ({s} − {k}) ÷ 2 = {b}."])


def m_left_of():
    m, k = rng.randint(4, 12), rng.randint(3, 8)
    p = 27 - m - k
    ans = L(p)
    return q(f"Which letter is {nth(k)} to the left of the {nth(m)} letter from the right of the English alphabet?", ans,
             [L(p + 1), L(p - 1), L(27 - m + k)], AT, AT_T,
             [f"The {nth(m)} from the right is letter {27 - m} ({L(27 - m)}).", f"{k} to the left: {27 - m} − {k} = {p}, which is {ans}."])


def m_sumcode():
    w1, w2 = rng.sample([w for w in WORDS if len(w) <= 5], 2)
    v1, v2 = sum(pos(c) for c in w1), sum(pos(c) for c in w2)
    return q(f"If {w1} is coded as {v1} (adding the letter positions A=1 … Z=26), what is the code for {w2}?", v2,
             [v2 + 1, v2 - 1, v2 + len(w2), v1], CD, CD_T,
             [f"{w1}: {' + '.join(str(pos(c)) for c in w1)} = {v1}.", f"{w2}: {' + '.join(str(pos(c)) for c in w2)} = {v2}."],
             asks=("letter-sum", w2))


# ---------------------------------------------------------------- hard
def h_alternating():
    a, p, r = rng.randint(2, 6), rng.randint(1, 4), rng.choice([2, 3])
    t = [a]
    for i in range(6):
        t.append(t[-1] + p if i % 2 == 0 else t[-1] * r)
    ans = t[6]
    # Six steps shown (+, ×, +, ×, +); the hidden seventh term comes from a × step.
    assert ans == t[5] * r
    return q(f"What comes next in the series? {seq(t[:6])}, ?", ans, [t[5] + p, ans + p, ans - p, t[5] + p * r], NS, NS_T,
             [f"The steps alternate: +{p}, then ×{r}.", f"The last step was +{p}, so the next is ×{r}: {t[5]} × {r} = {ans}."])


def h_wrong():
    a, g, inc = rng.randint(2, 9), rng.randint(2, 5), rng.randint(1, 3)
    good = [a]
    for i in range(5):
        good.append(good[-1] + g + inc * i)
    i_bad = rng.randint(2, 4)
    shown = list(good)
    shown[i_bad] = good[i_bad] + rng.choice([1, 2, -1])
    ans = shown[i_bad]
    others = [shown[j] for j in range(len(shown)) if j != i_bad]
    return q(f"One number in this series is wrong. Which one? {seq(shown)}", ans, others[::-1], NS, NS_T,
             [f"The gaps should grow by {inc} each time: {seq([g + inc * i for i in range(5)])}.", f"The correct series is {seq(good)}, so {ans} is wrong."])


def h_clock():
    h, m = rng.randint(1, 11), rng.choice([10, 14, 20, 26, 40, 44, 50])
    ans = clock_angle(h, m)
    assert ans == int(ans)
    ans = int(ans)
    return q(f"What is the smaller angle between the hour and minute hands of a clock at {h}:{m:02d}?", f"{ans}°",
             [f"{abs(30 * h - 6 * m) % 360}°", f"{ans + 5}°", f"{ans + 10}°", f"{360 - ans}°"], CC, CC_T,
             [f"Hour hand: 30 × {h} + 0.5 × {m} = {30 * h + 0.5 * m:g}°. Minute hand: 6 × {m} = {6 * m}°.",
              f"Difference = {abs(30 * h - 5.5 * m):g}°; the smaller angle is {ans}°."])


def h_revcode():
    n = rng.choice([1, 2])
    # A palindrome hides the reversal, so the rule couldn't be worked out from the example.
    w1, w2 = rng.sample([w for w in WORDS if w != w[::-1]], 2)
    ans = shift(w2, n)[::-1]
    return q(f"In a code, {w1} is written as {shift(w1, n)[::-1]}. How is {w2} written in that code?", ans,
             [shift(w2, n), shift(w2, -n)[::-1], shift(w2, n + 1)[::-1]], CD, CD_T,
             [f"Each letter moves {n} forward, then the word is written backwards.", f"{w2} → {shift(w2, n)} → {ans}."],
             asks=("code", w2, ans))


FACES = ["north", "east", "south", "west"]


def h_facing():
    start = rng.randint(0, 3)
    turns = [rng.choice(["right", "left"]) for _ in range(3)] + [rng.choice(["right", "left", "about"])]
    f = start
    for t in turns:
        f = (f + (1 if t == "right" else -1 if t == "left" else 2)) % 4
    words = [("turns right" if t == "right" else "turns left" if t == "left" else "turns around") for t in turns]
    return q(f"Isha faces {FACES[start]}. She {words[0]}, {words[1]}, {words[2]}, then {words[3]}. Which way is she facing now?", FACES[f].capitalize(),
             [FACES[(f + 2) % 4].capitalize(), FACES[(f + 1) % 4].capitalize(), FACES[(f + 3) % 4].capitalize()], DS, DS_T,
             ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", f"Starting {FACES[start]}, the net turn lands on {FACES[f]}."])


WORK = [(12, 24), (10, 15), (20, 30), (6, 12), (18, 36), (15, 30), (12, 36), (30, 60)]


def h_work():
    a, b = rng.choice(WORK)
    num = a * b
    assert num % (a + b) == 0
    ans = num // (a + b)
    return q(f"Aman can clean the barracks in {a} days and Dev in {b} days. Working together, how many days will they take?", f"{ans} days",
             [f"{(a + b) // 2} days", f"{ans + 2} days", f"{abs(b - a)} days", f"{ans - 1} days"], AR, AR_T,
             [f"In one day they do 1/{a} + 1/{b} = {a + b}/{num} of the job.", f"Together: {num} ÷ {a + b} = {ans} days."])


TEMPLATES = {
    "easy": [e_ap, e_rank, e_letters, e_between, e_percent, e_geo, e_backwards],
    "medium": [m_gaps, m_clock, m_calendar, m_code, m_distance, m_average, m_ages, m_left_of, m_sumcode],
    "hard": [h_alternating, h_wrong, h_clock, h_revcode, h_facing, h_work],
}


def problem_set_prompts():
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "generate_oir_problems.py")
    spec = importlib.util.spec_from_file_location("problems", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return {p["prompt"] for p in mod.PROBLEMS}


def build():
    assert sum(ROUNDS) == CONTESTS
    seen = problem_set_prompts()
    asked = set()
    pools = {level: [] for level in TEMPLATES}
    cursor = {level: 0 for level in TEMPLATES}
    for weeks in ROUNDS:
        for level, fns in TEMPLATES.items():
            need = MIX[level] * weeks
            out, tries = [], 0
            while len(out) < need:
                tries += 1
                assert tries < 5000, f"could not make {need} unique {level} questions"
                item = fns[cursor[level] % len(fns)]()
                cursor[level] += 1
                if item["prompt"] in seen or item["asks"] in asked:
                    continue
                seen.add(item["prompt"])
                asked.add(item["asks"])
                item["difficulty"] = level
                out.append(item)
            pools[level] += out
    ordered = []
    for c in range(CONTESTS):
        for level in ("easy", "medium", "hard"):
            ordered += pools[level][c * MIX[level]:(c + 1) * MIX[level]]
    return ordered


def check(items):
    """Every question has four distinct options, exactly one of them the computed answer."""
    assert len(items) == CONTESTS * sum(MIX.values())
    assert len({it["prompt"] for it in items}) == len(items), "a question repeats"
    assert len({it["asks"] for it in items}) == len(items), "a question asks the same thing as another"
    for it in items:
        labels = [it["answer"]] + it["wrong"]
        assert len(set(labels)) == 4, ("options repeat", it["prompt"])
        assert it["answer"] not in it["wrong"], ("the answer is also a wrong option", it["prompt"])


def sql_str(s):
    return "'" + s.replace("'", "''") + "'"


def main():
    rows = []
    items = build()
    check(items)
    for n, it in enumerate(items, start=1):
        key = f"ct-{n:03d}"
        labels = [it["answer"]] + it["wrong"]
        random.Random(key).shuffle(labels)
        options = [{"id": f"{key}-{'abcd'[i]}", "label": lab} for i, lab in enumerate(labels)]
        correct = options[labels.index(it["answer"])]["id"]
        guidance = {"assesses": it["topic"], "tips": it["steps"]}
        tags = "array[" + ", ".join(sql_str(t) for t in it["tags"]) + "]::text[]"
        rows.append(
            f"  ({sql_str(BANK)}, {sql_str(key)}, {n}, {sql_str(it['prompt'])}, "
            f"{sql_str(json.dumps(options, ensure_ascii=False))}::jsonb, {sql_str(correct)}, "
            f"{sql_str(json.dumps(guidance, ensure_ascii=False))}::jsonb, {sql_str(it['difficulty'])}, {tags}, 'EliteCadet')"
        )
    counts = {d: sum(1 for it in items if it["difficulty"] == d) for d in MIX}
    print(f"-- {len(items)} contest questions: {counts}", file=sys.stderr)
    print("insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, difficulty, tags, source) values")
    print(",\n".join(rows))
    print("on conflict (bank_slug, key) do nothing;")


if __name__ == "__main__":
    main()
