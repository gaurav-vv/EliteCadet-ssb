#!/usr/bin/env python3
"""Generate the EliteCadet OIR problem set (T119) and check every answer.

Every question here was written for EliteCadet. Nothing is copied from another
site, book or board. Where an answer can be computed (series, codes, clocks,
dates, directions, arithmetic), the script computes it and refuses to run if
the written answer disagrees. Word questions (analogies, odd one out, blood
relations, syllogisms) carry their reasoning in the solution text.

Usage:
  python3 -I scripts/content/generate_oir_problems.py > /tmp/problems.sql
The output is the INSERT block pasted into supabase/migrations/0046_problem_set.sql.
"""

import datetime
import json
import math
import random
import string
import sys

BANK = "oir-problems"
UP = string.ascii_uppercase
PROBLEMS = []


def L(i):
    """Letter for a 1-based alphabet position, wrapping around."""
    return UP[(i - 1) % 26]


def pos(ch):
    return UP.index(ch) + 1


def shift(word, n):
    return "".join(L(pos(c) + n) for c in word)


def add(prompt, answer, distractors, difficulty, tags, topic, steps):
    answer = str(answer)
    distractors = [str(d) for d in distractors]
    labels = [answer] + distractors
    assert len(labels) == 4, (prompt, labels)
    assert len(set(labels)) == 4, ("duplicate option", prompt, labels)
    assert difficulty in ("easy", "medium", "hard")
    n = len(PROBLEMS) + 1
    key = f"pr-{n:03d}"
    rng = random.Random(key)
    rng.shuffle(labels)
    options = [{"id": f"{key}-{'abcd'[i]}", "label": lab} for i, lab in enumerate(labels)]
    correct = options[labels.index(answer)]["id"]
    assert 1 <= len(prompt) <= 2000
    PROBLEMS.append({
        "key": key, "prompt": prompt, "options": options, "correct": correct,
        "difficulty": difficulty, "tags": tags, "guidance": {"assesses": topic, "tips": steps},
    })


def seq(terms):
    return ", ".join(str(t) for t in terms)


# ---------------------------------------------------------------- number series
NS = ["number-series"]
NS_T = "Number series: find the rule that links each term to the next"


def series(rule_terms, hidden, difficulty, rule_text, distractors):
    shown = rule_terms[:hidden]
    ans = rule_terms[hidden]
    add(f"What comes next in the series? {seq(shown)}, ?", ans, distractors, difficulty, NS, NS_T, rule_text(ans))


t = [3 + 4 * i for i in range(6)]
series(t, 4, "easy", lambda a: ["Each term is 4 more than the one before.", f"15 + 4 = {a}."], [18, 20, 21])
t = [2 * 3 ** i for i in range(6)]
series(t, 4, "easy", lambda a: ["Each term is 3 times the one before.", f"54 × 3 = {a}."], [108, 156, 160])
t = [i * i for i in range(1, 8)]
series(t, 5, "easy", lambda a: ["The terms are the squares 1², 2², 3², 4², 5².", f"The next is 6² = {a}."], [30, 35, 49])
t = [81 - 9 * i for i in range(6)]
series(t, 4, "easy", lambda a: ["Each term is 9 less than the one before.", f"54 − 9 = {a}."], [44, 46, 48])
t = [2]
for d in range(1, 7):
    t.append(t[-1] + d)
series(t, 6, "medium", lambda a: ["The gaps grow by one: +1, +2, +3, +4, +5.", f"Next gap is +6: 17 + 6 = {a}."], [21, 22, 24])
t = [math.factorial(i) for i in range(1, 8)]
series(t, 5, "medium", lambda a: ["Multiply by 2, then 3, then 4, then 5.", f"Next multiply by 6: 120 × 6 = {a}."], [600, 240, 840])
t = [5]
for _ in range(5):
    t.append(t[-1] * 2 + 1)
series(t, 4, "medium", lambda a: ["Each term is double the one before, plus 1.", f"47 × 2 + 1 = {a}."], [94, 93, 96])
t = [i * i + 1 for i in range(1, 8)]
series(t, 5, "medium", lambda a: ["The terms are 1²+1, 2²+1, 3²+1, 4²+1, 5²+1.", f"The next is 6² + 1 = {a}."], [35, 36, 38])
t = [4]
for i in range(6):
    t.append(t[-1] + (5 if i % 2 == 0 else -2))
series(t, 5, "medium", lambda a: ["The steps alternate: +5, then −2.", f"The next step is +5: 10 + 5 = {a}."], [8, 12, 14])
t = [3]
for d in range(2, 14, 2):
    t.append(t[-1] + d)
series(t, 5, "medium", lambda a: ["The gaps are 2, 4, 6, 8: each grows by 2.", f"Next gap is 10: 23 + 10 = {a}."], [31, 32, 35])
t = [i ** 3 - 1 for i in range(1, 8)]
series(t, 5, "hard", lambda a: ["The terms are one less than the cubes: 1³−1, 2³−1, 3³−1, 4³−1, 5³−1.", f"The next is 6³ − 1 = {a}."], [216, 214, 196])
primes = [2, 3, 5, 7, 11, 13, 17, 19]
series(primes, 6, "medium", lambda a: ["These are the prime numbers in order.", f"The prime after 13 is {a}."], [15, 19, 16])
fib = [1, 1]
while len(fib) < 10:
    fib.append(fib[-1] + fib[-2])
series(fib, 7, "medium", lambda a: ["Each term is the sum of the two before it.", f"8 + 13 = {a}."], [18, 20, 26])
t = [6]
for d in range(5, 35, 5):
    t.append(t[-1] + d)
series(t, 5, "hard", lambda a: ["The gaps are 5, 10, 15, 20: multiples of 5.", f"Next gap is 25: 56 + 25 = {a}."], [76, 80, 86])
t = [3]
for i in range(7):
    t.append(t[-1] + 1 if i % 2 == 0 else t[-1] * 3)
series(t, 6, "hard", lambda a: ["The steps alternate: +1, then ×3.", f"The next step is ×3: 40 × 3 = {a}."], [41, 117, 123])
t = [120]
for d in range(2, 7):
    t.append(t[-1] // d)
assert t[:5] == [120, 60, 20, 5, 1]
series(t, 4, "hard", lambda a: ["Divide by 2, then 3, then 4.", f"Next divide by 5: 5 ÷ 5 = {a}."], [0, 2, "1/2"])
# Wrong term
good = [2]
for _ in range(5):
    good.append(good[-1] * 2 + 1)
shown = list(good)
shown[4] = 48
assert good[4] == 47
add(f"One number in this series is wrong. Which one? {seq(shown)}", 48, [23, 11, 95], "hard", NS, NS_T,
    ["The rule is: double the term and add 1 (2, 5, 11, 23, 47, 95).", "23 × 2 + 1 = 47, so 48 is wrong."])

# ---------------------------------------------------------------- letter series
LS = ["letter-series"]
LS_T = "Letter series: use letter positions (A=1 … Z=26) to find the step"


def letters(start, steps):
    out = [start]
    for s in steps:
        out.append(out[-1] + s)
    return [L(p) for p in out]


s = letters(1, [2, 2, 2, 2])
add(f"What comes next? {', '.join(s[:4])}, ?", s[4], ["H", "J", "K"], "easy", LS, LS_T, ["Each letter skips one: A(1), C(3), E(5), G(7).", f"Next is 9 = {s[4]}."])
s = letters(26, [-2, -2, -2, -2])
add(f"What comes next? {', '.join(s[:4])}, ?", s[4], ["S", "Q", "P"], "easy", LS, LS_T, ["Each letter goes back two: Z(26), X(24), V(22), T(20).", f"Next is 18 = {s[4]}."])
s = letters(2, [3, 3, 3, 3])
add(f"What comes next? {', '.join(s[:4])}, ?", s[4], ["M", "O", "L"], "easy", LS, LS_T, ["Each step is +3: B(2), E(5), H(8), K(11).", f"Next is 14 = {s[4]}."])
pairs = [L(i) + L(27 - i) for i in range(1, 6)]
add(f"What comes next? {', '.join(pairs[:4])}, ?", pairs[4], ["EW", "FV", "EU"], "medium", LS, LS_T,
    ["The first letter moves forward (A, B, C, D), the second moves back (Z, Y, X, W).", f"Next is {pairs[4]}."])
s = letters(1, [1, 2, 3, 4, 5])
add(f"What comes next? {', '.join(s[:5])}, ?", s[5], ["O", "Q", "N"], "medium", LS, LS_T,
    ["The gaps grow: +1, +2, +3, +4 (A, B, D, G, K).", f"Next gap is +5: K(11) + 5 = 16 = {s[5]}."])
trip = ["".join(L(i + k) for k in (0, 2, 4)) for i in range(1, 5)]
add(f"What comes next? {', '.join(trip[:3])}, ?", trip[3], ["DEF", "EGI", "DFG"], "medium", LS, LS_T,
    ["Each group is three letters with a gap of one (A C E).", "Each new group starts one letter later.", f"The fourth group starts at D: {trip[3]}."])
s = letters(3, [3, 4, 5, 6])
add(f"What comes next? {', '.join(s[:4])}, ?", s[4], ["T", "V", "S"], "hard", LS, LS_T,
    ["The gaps grow: +3, +4, +5 (C, F, J, O).", f"Next gap is +6: O(15) + 6 = 21 = {s[4]}."])
pairs = [L(i) + L(i + 1) for i in range(1, 14, 3)]
add(f"What comes next? {', '.join(pairs[:4])}, ?", pairs[4], ["LM", "NO", "MO"], "easy", LS, LS_T,
    ["Each pair is two letters in a row; the next pair starts three letters later.", f"After JK comes {pairs[4]}."])
s = letters(26, [-3, -4, -5, -6])
add(f"What comes next? {', '.join(s[:4])}, ?", s[4], ["I", "G", "J"], "hard", LS, LS_T,
    ["The letters go back by 3, 4, 5 (Z, W, S, N).", f"Next go back 6: N(14) − 6 = 8 = {s[4]}."])

# ---------------------------------------------------------------- coding-decoding
CD = ["coding-decoding"]
CD_T = "Coding-decoding: find how each letter is changed, then apply the same change"

add("If CAT is written as DBU, how is DOG written?", shift("DOG", 1), ["EPF", "CNF", "EOH"], "easy", CD, CD_T,
    ["Each letter moves one step forward: C→D, A→B, T→U.", f"D→E, O→P, G→H gives {shift('DOG', 1)}."])
assert shift("CAT", 1) == "DBU"
assert shift("FISH", -1) == "EHRG"
add("If FISH is written as EHRG, how is BIRD written?", shift("BIRD", -1), ["CJSE", "AHRC", "AIQC"], "easy", CD, CD_T,
    ["Each letter moves one step back: F→E, I→H, S→R, H→G.", f"B→A, I→H, R→Q, D→C gives {shift('BIRD', -1)}."])
add("If TEAM is written as MAET, how is CADET written?", "CADET"[::-1], ["TEDCA", "TDEAC", "CTEDA"], "easy", CD, CD_T,
    ["TEAM is written backwards as MAET.", "CADET backwards is TEDAC."])
assert shift("ARMY", 2) == "CTOA"
add("If ARMY is written as CTOA, how is NAVY written?", shift("NAVY", 2), ["PCWA", "OBWZ", "PCXZ"], "medium", CD, CD_T,
    ["Each letter moves two steps forward, wrapping from Z to A: Y→A.", f"N→P, A→C, V→X, Y→A gives {shift('NAVY', 2)}."])


def mirror(w):
    return "".join(L(27 - pos(c)) for c in w)


assert mirror("ARMY") == "ZINB"
add("If ARMY is written as ZINB, how is NAVY written?", mirror("NAVY"), ["MZEA", "NZEB", "MAEB"], "hard", CD, CD_T,
    ["Each letter is swapped with its opposite in the alphabet: A↔Z, R↔I, M↔N, Y↔B.", f"N→M, A→Z, V→E, Y→B gives {mirror('NAVY')}."])


def psum(w):
    return sum(pos(c) for c in w)


assert psum("CAB") == 6 and psum("ACE") == 9
add("If CAB is coded as 6 and ACE as 9, what is the code for BED?", psum("BED"), [10, 12, 13], "medium", CD, CD_T,
    ["The code is the sum of the letter positions: C(3)+A(1)+B(2) = 6.", f"B(2) + E(5) + D(4) = {psum('BED')}."])


def growshift(w):
    return "".join(L(pos(c) + i + 1) for i, c in enumerate(w))


assert growshift("PEN") == "QGQ"
add("If PEN is written as QGQ, how is INK written?", growshift("INK"), ["JON", "JPM", "KPN"], "hard", CD, CD_T,
    ["The first letter moves +1, the second +2, the third +3: P→Q, E→G, N→Q.", f"I→J, N→P, K→N gives {growshift('INK')}."])
add("In a code, 2 is written as 5, 3 as 10 and 4 as 17. How is 6 written?", 6 * 6 + 1, [36, 26, 35], "medium", CD, CD_T,
    ["Each number is squared and 1 is added: 2²+1 = 5, 3²+1 = 10, 4²+1 = 17.", "6² + 1 = 37."])
add('In a code language, "drill hard daily" is "po ne su", "work hard always" is "ri su ta" and "daily work matters" is "ta po ze". What is the code for "drill"?',
    "ne", ["po", "su", "ri"], "medium", CD, CD_T,
    ['"hard" is in the first two sentences and so is "su": hard = su.', '"daily" is in the first and third, and so is "po": daily = po.',
     'That leaves "ne" for "drill" in the first sentence.'])
assert shift("LEAD", -2) == "JCYB"
add("If LEAD is written as JCYB, how is RANK written?", shift("RANK", -2), ["PZLI", "QYLJ", "PYMI"], "medium", CD, CD_T,
    ["Each letter moves two steps back, wrapping from A to Y.", f"R→P, A→Y, N→L, K→I gives {shift('RANK', -2)}."])
code = "".join(str(pos(c)) for c in "FACE")
assert "".join(str(pos(c)) for c in "BAD") == "214"
add("If BAD is written as 214, how is FACE written?", code, ["6153", "5136", "6134"], "easy", CD, CD_T,
    ["Each letter is replaced by its position: B=2, A=1, D=4.", f"F=6, A=1, C=3, E=5 gives {code}."])


def swap_pairs(w):
    out = ""
    for i in range(0, len(w) - 1, 2):
        out += w[i + 1] + w[i]
    if len(w) % 2:
        out += w[-1]
    return out


assert swap_pairs("MARCH") == "AMCRH"
add("If MARCH is written as AMCRH, how is TRAIN written?", swap_pairs("TRAIN"), ["RTAIN", "TRIAN", "RTIAM"], "medium", CD, CD_T,
    ["Letters are swapped in pairs: MA→AM, RC→CR, and H stays last.", f"TR→RT, AI→IA, N stays: {swap_pairs('TRAIN')}."])

# ---------------------------------------------------------------- analogy
AN = ["analogy"]
AN_T = "Analogy: name the link in the first pair, then find the word with the same link"

add("Pilot is to Aircraft as Sailor is to ____", "Ship", ["Ocean", "Anchor", "Port"], "easy", AN, AN_T,
    ["A pilot operates an aircraft.", "A sailor works a ship. The ocean and port are places, the anchor is a part."])
add("Doctor is to Hospital as Teacher is to ____", "School", ["Book", "Student", "Lesson"], "easy", AN, AN_T,
    ["A doctor works in a hospital.", "A teacher works in a school."])
add("Thermometer is to Temperature as Barometer is to ____", "Atmospheric pressure", ["Humidity", "Wind speed", "Rainfall"], "easy", AN, AN_T,
    ["A thermometer measures temperature.", "A barometer measures atmospheric pressure."])
add("Book is to Chapter as Building is to ____", "Floor", ["Cement", "Architect", "City"], "medium", AN, AN_T,
    ["A book is divided into chapters.", "A building is divided into floors. Cement is a material, not a division."])
add("Hand is to Glove as Foot is to ____", "Sock", ["Toe", "Ankle", "Knee"], "easy", AN, AN_T,
    ["A glove is worn over the hand.", "A sock is worn over the foot; toe, ankle and knee are body parts."])
add("Lion is to Pride as Wolf is to ____", "Pack", ["Herd", "Flock", "Swarm"], "medium", AN, AN_T,
    ["A group of lions is a pride.", "A group of wolves is a pack (herd: cattle, flock: birds, swarm: bees)."])
add("3 is to 27 as 4 is to ____", 4 ** 3, [16, 12, 81], "easy", AN + ["number-series"], AN_T,
    ["27 is 3 cubed (3 × 3 × 3).", "4 cubed is 64."])
add("5 is to 26 as 7 is to ____", 7 * 7 + 1, [49, 48, 51], "medium", AN, AN_T,
    ["26 is 5² + 1.", "7² + 1 = 50."])
add("12 is to 144 as 15 is to ____", 15 * 15, [180, 215, 235], "easy", AN, AN_T,
    ["144 is 12 squared.", "15 squared is 225."])
add("Cub is to Lion as Calf is to ____", "Cow", ["Horse", "Goat", "Sheep"], "easy", AN, AN_T,
    ["A cub is a young lion.", "A calf is a young cow (a foal is a young horse, a kid a young goat, a lamb a young sheep)."])
add("Ornithology is to Birds as Entomology is to ____", "Insects", ["Word origins", "Fish", "Fossils"], "medium", AN, AN_T,
    ["Ornithology is the study of birds.", "Entomology is the study of insects (word origins is etymology)."])
add("6 is to 35 as 11 is to ____", 11 * 11 - 1, [121, 110, 132], "hard", AN, AN_T,
    ["35 is 6² − 1.", "11² − 1 = 120."])
add("ABC is to ZYX as DEF is to ____", mirror("DEF"), ["WXU", "UVW", "XWV"], "medium", AN + ["letter-series"], AN_T,
    ["Each letter of ABC is replaced by its opposite: A↔Z, B↔Y, C↔X.", f"D↔W, E↔V, F↔U gives {mirror('DEF')}."])
add("Tree is to Forest as Soldier is to ____", "Army", ["Weapon", "Uniform", "Camp"], "medium", AN, AN_T,
    ["Many trees together make a forest.", "Many soldiers together make an army."])

# ---------------------------------------------------------------- odd one out
OO = ["odd-one-out"]
OO_T = "Odd one out: find what most options share, then the one that doesn't"


def is_prime(n):
    return n > 1 and all(n % d for d in range(2, int(n ** 0.5) + 1))


add("Which one is different? Rifle, Pistol, Helmet, Carbine", "Helmet", ["Rifle", "Pistol", "Carbine"], "easy", OO, OO_T,
    ["Rifle, pistol and carbine are firearms.", "A helmet is protective gear, not a weapon."])
nums = [2, 3, 5, 9, 11]
assert [n for n in nums if not is_prime(n)] == [9]
add(f"Which number is different? {seq(nums)}", 9, [2, 5, 11], "easy", OO + ["number-series"], OO_T,
    ["2, 3, 5 and 11 are prime numbers.", "9 = 3 × 3, so it is not prime."])
add("Which one is different? Mercury, Venus, Moon, Mars", "Moon", ["Mercury", "Venus", "Mars"], "easy", OO, OO_T,
    ["Mercury, Venus and Mars are planets.", "The Moon is a natural satellite of the Earth."])
nums = [16, 25, 36, 48, 64]
assert [n for n in nums if math.isqrt(n) ** 2 != n] == [48]
add(f"Which number is different? {seq(nums)}", 48, [25, 36, 64], "easy", OO, OO_T,
    ["16, 25, 36 and 64 are perfect squares (4², 5², 6², 8²).", "48 is not a perfect square."])
add("Which one is different? Triangle, Square, Cube, Pentagon", "Cube", ["Triangle", "Square", "Pentagon"], "medium", OO, OO_T,
    ["Triangle, square and pentagon are flat (2-D) shapes.", "A cube is a solid (3-D) shape."])
add("Which rank is different? Major, Colonel, Admiral, Brigadier", "Admiral", ["Major", "Colonel", "Brigadier"], "medium", OO, OO_T,
    ["Major, Colonel and Brigadier are Army ranks.", "Admiral is a Navy rank."])
nums = [121, 144, 169, 190, 196]
assert [n for n in nums if math.isqrt(n) ** 2 != n] == [190]
add(f"Which number is different? {seq(nums)}", 190, [121, 169, 196], "medium", OO, OO_T,
    ["121, 144, 169 and 196 are 11², 12², 13² and 14².", "190 is not a perfect square."])
groups = ["BDF", "HJL", "NPR", "TVW"]
odd = [g for g in groups if not (pos(g[1]) - pos(g[0]) == 2 and pos(g[2]) - pos(g[1]) == 2)]
assert odd == ["TVW"]
add(f"Which group is different? {', '.join(groups)}", "TVW", ["BDF", "HJL", "NPR"], "medium", OO + ["letter-series"], OO_T,
    ["In BDF, HJL and NPR each letter is two after the one before.", "In TVW, W is only one after V (it would be TVX)."])
add("Which one is different? Copper, Iron, Silver, Brass", "Brass", ["Copper", "Iron", "Silver"], "medium", OO, OO_T,
    ["Copper, iron and silver are pure metals (elements).", "Brass is an alloy of copper and zinc."])
nums = [8, 27, 64, 100, 125]
assert [n for n in nums if round(n ** (1 / 3)) ** 3 != n] == [100]
add(f"Which number is different? {seq(nums)}", 100, [27, 64, 125], "easy", OO, OO_T,
    ["8, 27, 64 and 125 are cubes (2³, 3³, 4³, 5³).", "100 is a square, not a cube."])
pairs = [(2, 8), (3, 27), (4, 64), (5, 120)]
assert [p for p in pairs if p[0] ** 3 != p[1]] == [(5, 120)]
add("Which pair is different? (2, 8), (3, 27), (4, 64), (5, 120)", "(5, 120)", ["(2, 8)", "(3, 27)", "(4, 64)"], "hard", OO, OO_T,
    ["In each pair the second number is the cube of the first: 2³ = 8, 3³ = 27, 4³ = 64.", "5³ is 125, not 120."])
nums = [13, 17, 21, 29, 31]
assert [n for n in nums if not is_prime(n)] == [21]
add(f"Which number is different? {seq(nums)}", 21, [13, 29, 31], "medium", OO, OO_T,
    ["13, 17, 29 and 31 are prime numbers.", "21 = 3 × 7, so it is not prime."])

# ---------------------------------------------------------------- blood relations
BR = ["blood-relations"]
BR_T = "Blood relations: draw a small family tree, one statement at a time"

add("Ravi is the son of Meena. Meena is the daughter of Kamla. How is Kamla related to Ravi?", "Grandmother",
    ["Mother", "Aunt", "Sister"], "easy", BR, BR_T, ["Kamla is Meena's mother.", "Meena is Ravi's mother, so Kamla is Ravi's grandmother."])
add("Pointing to a boy, Anita said, \"He is the son of my father's only son.\" How is the boy related to Anita?", "Nephew",
    ["Brother", "Son", "Cousin"], "medium", BR, BR_T,
    ["Anita is a woman, so her father's only son is her brother.", "The boy is her brother's son: her nephew."])
add("A is B's brother. C is A's mother. D is C's father. How is D related to B?", "Grandfather",
    ["Father", "Uncle", "Brother"], "easy", BR, BR_T, ["C is the mother of A and B.", "D is C's father, so D is B's grandfather."])
add("X and Y are a married couple. Z is their only daughter. W is Z's son. How is X related to W, if X is a man?", "Grandfather",
    ["Father", "Uncle", "Brother-in-law"], "easy", BR, BR_T, ["X is Z's father.", "W is Z's son, so X is W's grandfather."])
add("Introducing a woman, Arjun said, \"Her mother is the only daughter of my mother.\" How is the woman related to Arjun?", "Niece",
    ["Sister", "Daughter", "Cousin"], "medium", BR, BR_T,
    ["Arjun is a man, so the only daughter of his mother is his sister.", "The woman is his sister's daughter: his niece."])
add("P is the sister of Q. Q is the brother of R. R is the son of S. How is S related to P?", "Father or mother (S's gender isn't given)",
    ["Father", "Mother", "Uncle"], "hard", BR, BR_T,
    ["P, Q and R are siblings, and S is R's parent, so S is P's parent too.", "Nothing tells us whether S is a man or a woman, so we can't say father or mother."])
members = 1 + 1 + 3 + 3 + 3 * 2
assert members == 14
add("A family has a man, his wife, their three sons, the sons' wives, and two children for each son. How many people are in the family?", members,
    [12, 13, 16], "medium", BR, BR_T, ["Man and wife: 2. Three sons and their wives: 6.", "Two children for each of three sons: 6. Total 2 + 6 + 6 = 14."])
add("M is the father of N. N is the sister of O. O is the father of P. How is N related to P?", "Aunt",
    ["Mother", "Sister", "Grandmother"], "medium", BR, BR_T, ["N is a woman and O's sister.", "O is P's father, so N is P's father's sister: P's aunt."])

# ---------------------------------------------------------------- direction sense
DS = ["direction-sense"]
DS_T = "Direction sense: track the facing direction, then sketch each move"
HEAD = {"N": (0, 1), "E": (1, 0), "S": (0, -1), "W": (-1, 0)}
ORDER = "NESW"


def walk(face, moves):
    x = y = 0
    for turn, dist in moves:
        if turn == "R":
            face = ORDER[(ORDER.index(face) + 1) % 4]
        elif turn == "L":
            face = ORDER[(ORDER.index(face) - 1) % 4]
        dx, dy = HEAD[face]
        x, y = x + dx * dist, y + dy * dist
    return x, y


def describe(x, y, unit):
    d = math.hypot(x, y)
    if x and y:
        raise ValueError("diagonal result")
    word = {(1, 0): "East", (-1, 0): "West", (0, 1): "North", (0, -1): "South"}[(int(math.copysign(1, x)) if x else 0, int(math.copysign(1, y)) if y else 0)]
    return f"{int(d)} {unit} {word}"


a = describe(*walk("N", [("", 5), ("R", 3), ("R", 5)]), "km")
add("You walk 5 km north, turn right and walk 3 km, then turn right again and walk 5 km. Where are you from the start?", a,
    ["3 km West", "5 km East", "8 km North"], "easy", DS, DS_T, ["North 5, then right means east 3, then right means south 5.", f"The north and south moves cancel: {a}."])
faces = ORDER[(ORDER.index("N") + 1 + 2) % 4]
assert faces == "W"
add("A cadet faces north, turns 90° clockwise, then turns 180°. Which way is the cadet facing now?", "West",
    ["East", "South", "North"], "easy", DS, DS_T, ["90° clockwise from north is east.", "A further 180° turn from east faces west."])
dist = math.hypot(6, 8)
assert dist == 10
add("You walk 6 km east and then 8 km north. How far are you from the start in a straight line?", "10 km",
    ["14 km", "12 km", "2 km"], "medium", DS + ["arithmetic"], DS_T, ["The two walks make a right angle.", "Distance = √(6² + 8²) = √100 = 10 km."])
a = describe(*walk("S", [("", 10), ("L", 20), ("L", 10), ("R", 5)]), "m")
add("You walk 10 m south, turn left and walk 20 m, turn left and walk 10 m, then turn right and walk 5 m. Where are you from the start?", a,
    ["25 m West", "20 m East", "15 m East"], "medium", DS, DS_T,
    ["Facing south, a left turn faces east (20 m). Another left faces north (10 m). A right turn faces east again (5 m).", f"The south and north moves cancel; 20 + 5 east gives {a}."])
add("Early in the morning, a cadet's shadow falls to their right. Which way is the cadet facing?", "South",
    ["North", "East", "West"], "hard", DS, DS_T,
    ["In the morning the sun is in the east, so shadows point west.", "If west is on the cadet's right, the cadet is facing south."])
deg = (180 - 135) % 360
assert deg == 45
add("A cadet faces south and turns 135° anticlockwise. Which way is the cadet facing now?", "North-east",
    ["North-west", "South-east", "East"], "hard", DS, DS_T,
    ["Anticlockwise from south: 45° is south-east, 90° is east.", "A further 45° (135° in all) is north-east."])
B = (-4, 0)
C = (B[0], B[1] - 3)
D = (C[0] + 4, C[1])
assert D == (0, -3)
add("Town B is 4 km west of town A. Town C is 3 km south of B. Town D is 4 km east of C. Where is D from A?", "3 km South",
    ["4 km East", "5 km South-west", "3 km North"], "medium", DS, DS_T, ["Going 4 km west and later 4 km east cancels out.", "Only the 3 km south remains: D is 3 km south of A."])
a = describe(*walk("N", [("", 2), ("R", 3), ("L", 6), ("L", 3)]), "km")
add("You walk 2 km north, turn right and walk 3 km, turn left and walk 6 km, then turn left and walk 3 km. Where are you from the start?", a,
    ["6 km North", "11 km North", "8 km East"], "easy", DS, DS_T,
    ["North 2, right is east 3, left is north 6, left is west 3.", f"East and west cancel; 2 + 6 north gives {a}."])

# ---------------------------------------------------------------- ranking and order
RO = ["ranking-order"]
RO_T = "Ranking and order: write the positions down, then count"

add("In a row of 25 cadets, Aman is 9th from the front. What is his position from the back?", 25 - 9 + 1, [16, 18, 15], "easy", RO, RO_T,
    ["Position from the back = total − position from the front + 1.", "25 − 9 + 1 = 17."])
add("Ria is 12th from the left and 19th from the right in a row. How many people are in the row?", 12 + 19 - 1, [31, 29, 32], "easy", RO, RO_T,
    ["Ria is counted in both positions, so subtract 1.", "12 + 19 − 1 = 30."])
add("S is taller than P, P is taller than Q, and Q is taller than R. Who is the shortest?", "R", ["Q", "P", "S"], "easy", RO, RO_T,
    ["Order from tallest: S, P, Q, R.", "R is the shortest."])
import itertools  # noqa: E402

orders = [o for o in itertools.permutations("ABCDE") if o[0] == "E" and o.index("C") < o.index("A") < o.index("B") < o.index("D")]
assert len(orders) == 1 and orders[0][2] == "A"
add("Five cadets ran a race. E finished first. A finished before B but after C. D finished after B. Who finished third?", "A",
    ["C", "B", "D"], "medium", RO, RO_T, ["E is first; the rest are in the order C, A, B, D.", "So the order is E, C, A, B, D and A is third."])
vikram, gap = 7, 4
sunil_front = vikram + gap + 1
total = sunil_front + 11 - 1
assert total == 22
add("In a queue, Vikram is 7th from the front and Sunil is 11th from the back. Vikram is ahead of Sunil and there are 4 people between them. How many people are in the queue?",
    total, [21, 23, 26], "hard", RO, RO_T, ["Sunil is 7 + 4 + 1 = 12th from the front.", "Total = 12 + 11 − 1 = 22."])

# ---------------------------------------------------------------- calendar and clock
CC = ["calendar-clock"]
CC_T = "Clocks and calendars: the hour hand moves 0.5° a minute, the minute hand 6°"


def angle(h, m):
    a = abs(30 * h - 5.5 * m) % 360
    return int(min(a, 360 - a))


add("What is the angle between the hands of a clock at 3:00?", f"{angle(3, 0)}°", ["60°", "120°", "180°"], "easy", CC, CC_T,
    ["Each hour mark is 30° apart.", "At 3:00 the hands are 3 hours apart: 3 × 30° = 90°."])
add("What is the angle between the hands of a clock at 4:20?", f"{angle(4, 20)}°", ["0°", "20°", "5°"], "medium", CC, CC_T,
    ["Angle = |30 × hours − 5.5 × minutes|.", "|120 − 110| = 10°."])
add("What is the angle between the hands of a clock at 7:30?", f"{angle(7, 30)}°", ["30°", "60°", "15°"], "medium", CC, CC_T,
    ["Angle = |30 × hours − 5.5 × minutes|.", "|210 − 165| = 45°."])
d1 = datetime.date(2026, 1, 1)
d2 = datetime.date(2026, 3, 1)
assert d1.strftime("%A") == "Thursday"
add("1 January 2026 is a Thursday. What day of the week is 1 March 2026?", d2.strftime("%A"), ["Saturday", "Monday", "Friday"], "medium", CC, CC_T,
    ["January has 31 days and February 2026 has 28: 59 days in all.", "59 = 8 weeks + 3 days, and Thursday + 3 days is Sunday."])
add("How many times do the hands of a clock point exactly the same way in 12 hours?", 11, [12, 10, 24], "hard", CC, CC_T,
    ["The minute hand gains a full lap on the hour hand every 12/11 hours.", "In 12 hours that happens 11 times (the meeting at 12:00 is counted once)."])
mirror_h, mirror_m = 3, 40
total_min = (11 * 60 + 60) - (mirror_h * 60 + mirror_m)
actual = f"{total_min // 60}:{total_min % 60:02d}"
assert actual == "8:20"
add("A clock seen in a mirror shows 3:40. What is the actual time?", actual, ["9:20", "8:40", "4:20"], "hard", CC, CC_T,
    ["For a mirror image, subtract the shown time from 11:60.", "11:60 − 3:40 = 8:20."])
wd = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
ans = wd[(wd.index("Wednesday") + 45) % 7]
add("Today is Wednesday. What day will it be 45 days from today?", ans, ["Friday", "Sunday", "Thursday"], "easy", CC, CC_T,
    ["45 days is 6 weeks and 3 days.", f"Wednesday + 3 days is {ans}."])
ans = wd[(wd.index("Thursday") + 2 + 2) % 7]
add("If the day before yesterday was Thursday, what day is the day after tomorrow?", ans, ["Sunday", "Tuesday", "Saturday"], "medium", CC, CC_T,
    ["The day before yesterday was Thursday, so today is Saturday.", f"The day after tomorrow is {ans}."])

# ---------------------------------------------------------------- arithmetic reasoning
AR = ["arithmetic"]
AR_T = "Arithmetic reasoning: turn the words into one simple equation"

speed = 2.4 / (12 / 60)
assert round(speed, 9) == 12
add("A cadet runs 2.4 km in 12 minutes. What is the average speed in km per hour?", "12 km/h", ["10 km/h", "14.4 km/h", "20 km/h"], "medium", AR, AR_T,
    ["12 minutes is 1/5 of an hour.", "2.4 km × 5 = 12 km per hour."])
add("Boys and girls in a class are in the ratio 3 : 2. There are 40 students. How many are girls?", 40 * 2 // 5, [24, 20, 18], "easy", AR, AR_T,
    ["3 + 2 = 5 parts make 40, so one part is 8.", "Girls are 2 parts: 16."])
net = 1.2 * 0.8
assert round(net, 4) == 0.96
add("A price goes up by 20% and then down by 20%. What is the overall change?", "4% decrease", ["No change", "4% increase", "2% decrease"], "medium", AR, AR_T,
    ["Start with 100. Up 20% gives 120.", "Down 20% of 120 is 24, giving 96: a 4% decrease."])
son = next(s for s in range(1, 100) if 3 * s + 10 == 2 * (s + 10))
add("A father is three times as old as his son. In 10 years he will be twice as old as his son. How old is the son now?", f"{son} years",
    ["5 years", "15 years", "20 years"], "medium", AR, AR_T, ["Let the son be s: 3s + 10 = 2(s + 10).", f"3s + 10 = 2s + 20, so s = {son}."])
together = 1 / (1 / 10 + 1 / 15)
assert round(together, 6) == 6
add("A can finish a job in 10 days and B in 15 days. How long will they take working together?", "6 days", ["12.5 days", "5 days", "8 days"], "medium", AR, AR_T,
    ["A does 1/10 and B 1/15 of the job each day: 3/30 + 2/30 = 5/30 = 1/6.", "So together they need 6 days."])
removed = 5 * 20 - 4 * 18
add("The average of 5 numbers is 20. When one number is removed, the average of the other 4 is 18. What number was removed?", removed, [2, 20, 24], "medium", AR, AR_T,
    ["The 5 numbers add to 5 × 20 = 100; the 4 add to 4 × 18 = 72.", f"The removed number is 100 − 72 = {removed}."])
secs = 200 / (72 * 1000 / 3600)
assert round(secs, 9) == 10
add("A train 200 m long runs at 72 km/h. How long does it take to pass a pole?", "10 seconds", ["20 seconds", "2.8 seconds", "15 seconds"], "medium", AR, AR_T,
    ["72 km/h = 72 × 1000 ÷ 3600 = 20 m per second.", "200 m ÷ 20 m/s = 10 seconds."])
add("What is 15% of 240?", 240 * 15 // 100, [32, 24, 40], "easy", AR, AR_T, ["10% of 240 is 24 and 5% is 12.", "24 + 12 = 36."])
hours = 6 * 8 // 4
add("6 cadets can dig a trench in 8 hours. How long would 4 cadets take, working at the same rate?", f"{hours} hours",
    ["6 hours", "10 hours", "16 hours"], "easy", AR, AR_T, ["The work is 6 × 8 = 48 cadet-hours.", f"48 ÷ 4 = {hours} hours."])
n = next(x for x in range(0, 100, 2) if x + (x + 2) + (x + 4) == 54)
add("The sum of three consecutive even numbers is 54. What is the largest of them?", n + 4, [18, 22, 16], "easy", AR, AR_T,
    ["The middle number is 54 ÷ 3 = 18.", f"The three are 16, 18, 20, so the largest is {n + 4}."])
x = 75 / 1.25
assert round(x, 9) == 60
add("A number increased by 25% becomes 75. What is the number?", 60, [50, 56, 65], "easy", AR, AR_T,
    ["Increasing by 25% multiplies by 1.25.", "75 ÷ 1.25 = 60."])
rate = 1 / 12 + 1 / 18 - 1 / 36
assert round(1 / rate, 6) == 9
add("Pipe A fills a tank in 12 hours and pipe B in 18 hours. Pipe C empties it in 36 hours. If all three are open, how long does the tank take to fill?", "9 hours",
    ["6 hours", "12 hours", "7.2 hours"], "hard", AR, AR_T,
    ["In one hour: 1/12 + 1/18 − 1/36 = 3/36 + 2/36 − 1/36 = 4/36 = 1/9 of the tank.", "So it fills in 9 hours."])
add("10 people meet and each shakes hands once with every other person. How many handshakes are there?", 10 * 9 // 2, [90, 50, 100], "hard", AR, AR_T,
    ["Each of 10 people shakes 9 hands: 90, but that counts every handshake twice.", "90 ÷ 2 = 45."])

# ---------------------------------------------------------------- syllogism
SY = ["syllogism"]
SY_T = "Syllogism: take the statements as true, even if they seem unusual, and check what must follow"

add("Statements: All cadets are disciplined. Ravi is a cadet. Which conclusion follows?", "Ravi is disciplined",
    ["Ravi is not disciplined", "All disciplined people are cadets", "It cannot be decided"], "easy", SY, SY_T,
    ["Every cadet is disciplined, and Ravi is a cadet.", "So Ravi must be disciplined."])
add("Statements: All pilots are officers. Some officers are engineers. Conclusions: I. Some pilots are engineers. II. Some officers are pilots. Which follow?", "Only II follows",
    ["Only I follows", "Both follow", "Neither follows"], "hard", SY, SY_T,
    ["All pilots are inside the group of officers, so some officers are pilots: II follows.", "The engineers may be officers who aren't pilots, so I doesn't have to be true."])
add("Statements: No soldier is lazy. Some athletes are soldiers. Which conclusion follows?", "Some athletes are not lazy",
    ["All athletes are lazy", "No athlete is lazy", "Some soldiers are lazy"], "medium", SY, SY_T,
    ["The athletes who are soldiers can't be lazy.", "So at least some athletes are not lazy; nothing is known about the others."])
add("Statements: All squares are rectangles. All rectangles are quadrilaterals. Which conclusion follows?", "All squares are quadrilaterals",
    ["All quadrilaterals are squares", "Some rectangles are not quadrilaterals", "No square is a quadrilateral"], "easy", SY, SY_T,
    ["Squares sit inside rectangles, and rectangles sit inside quadrilaterals.", "So every square is a quadrilateral."])
add("Statements: Some books are pens. All pens are bags. Conclusions: I. Some books are bags. II. All bags are books. Which follow?", "Only I follows",
    ["Only II follows", "Both follow", "Neither follows"], "medium", SY, SY_T,
    ["The books that are pens are also bags, so some books are bags: I follows.", "Nothing says every bag is a book, so II doesn't follow."])

# ---------------------------------------------------------------- alphabet test
AT = ["alphabet-test"]
AT_T = "Alphabet test: know the letter positions (A=1 … Z=26) and count carefully"

add("Which letter is 7th to the right of the 10th letter from the left of the English alphabet?", L(10 + 7), ["P", "R", "C"], "medium", AT, AT_T,
    ["The 10th letter is J.", f"7 to the right of J is the 17th letter: {L(17)}."])
rev = UP[::-1]
add("If the English alphabet is written backwards, which letter is 5th from the left?", rev[4], ["E", "U", "W"], "easy", AT, AT_T,
    ["Written backwards it starts Z, Y, X, W, V.", f"The 5th letter is {rev[4]}."])
between = pos("S") - pos("M") - 1
add("How many letters are there between M and S in the English alphabet?", between, [6, 4, 7], "easy", AT, AT_T,
    ["The letters between are N, O, P, Q, R.", f"That is {between} letters."])
word = "DEFENCE"
repeats = len([c for c in set(word) if word.count(c) > 1])
assert repeats == 1
add("In the word DEFENCE, how many different letters appear more than once?", repeats, [2, 3, 0], "medium", AT, AT_T,
    ["The letters are D, E, F, E, N, C, E.", "Only E repeats (three times), so the answer is 1."])
words = ["Cadet", "Cabin", "Camel", "Canal", "Cable"]
third = sorted(words)[2]
add(f"Arrange these words in dictionary order: {', '.join(words)}. Which word comes third?", third, ["Cable", "Camel", "Canal"], "medium", AT, AT_T,
    ["All start with Ca, so compare the third letter: b, b, d, m, n.", "Cabin and Cable come first (i before l), then Cadet."])
ordered = "".join(sorted("ARMY"))
add("If the letters of ARMY are arranged in alphabetical order, which letter is third?", ordered[2], ["M", "Y", "A"], "easy", AT, AT_T,
    [f"In alphabetical order the letters are {', '.join(ordered)}.", f"The third is {ordered[2]}."])


# ---------------------------------------------------------------- output
def sql_str(s):
    return "'" + s.replace("'", "''") + "'"


def main():
    keys = [p["key"] for p in PROBLEMS]
    assert len(keys) == len(set(keys))
    prompts = [p["prompt"] for p in PROBLEMS]
    assert len(prompts) == len(set(prompts)), "duplicate prompt"
    counts = {d: sum(1 for p in PROBLEMS if p["difficulty"] == d) for d in ("easy", "medium", "hard")}
    print(f"-- {len(PROBLEMS)} problems: {counts['easy']} easy, {counts['medium']} medium, {counts['hard']} hard", file=sys.stderr)
    rows = []
    for i, p in enumerate(PROBLEMS, start=1):
        tags = "array[" + ", ".join(sql_str(t) for t in p["tags"]) + "]::text[]"
        rows.append(
            f"  ({sql_str(BANK)}, {sql_str(p['key'])}, {i}, {sql_str(p['prompt'])}, "
            f"{sql_str(json.dumps(p['options'], ensure_ascii=False))}::jsonb, {sql_str(p['correct'])}, "
            f"{sql_str(json.dumps(p['guidance'], ensure_ascii=False))}::jsonb, {sql_str(p['difficulty'])}, {tags}, 'EliteCadet')"
        )
    print("insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, difficulty, tags, source) values")
    print(",\n".join(rows))
    print("on conflict (bank_slug, key) do nothing;")


if __name__ == "__main__":
    main()
