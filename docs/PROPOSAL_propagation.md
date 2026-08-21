# PROPOSAL: the eight missing propagation rules

Status: DRAFT, awaiting user approval. Nothing here is implemented.
Drafted 2026-08-21, Phase 1 order-of-work step 5.

BRIEF section 2.4 supplies seven rules and says "Fifteen rules is plenty". The
other eight are design authoring: new causal claims about how damage moves down
a bloodline. They are drafted here rather than invented in a commit, because a
propagation rule is a story the game will tell a stranger a hundred times, and a
bad one is worse than a missing one.

Read the three findings first. Two of them change what the eight rules have to
be, so the rules are downstream of them.

---

## Three findings from reading the table against the code

### Finding A: the brief's own showcase sentence is not producible

Section 2.4 sells the whole system on this line:

> "Your grandmother's poverty made your father frugal, which made you resent
> him, and now your son will not call."

That sentence needs three links: poverty -> frugal, frugal -> resentful, and
resentful -> will not call. The table supplies the first. It does NOT supply the
second or the third. It has poverty -> frugal and poverty -> resentful as
SIBLINGS, both keyed on the same household condition, so under the shipped table
your father's frugality and your resentment are unrelated facts that happened to
the same house. Nothing transmits.

The chain the brief advertises cannot occur. Two of the eight rules below exist
to close it, and I would not recommend an approval that drops them.

### Finding B: two Mark types can never be produced

- `vigilant` has exactly one producer, the brief's rule 7, keyed on
  `parentHas("addiction", 0.4)`. There is no `addiction` Mark type in the
  catalog and nothing anywhere in src/ or test/ creates one. Verified by grep,
  zero hits. So rule 7 never fires and `vigilant` is dead code.
- `estranged_from_parent` has two producers: the feud threat, which nothing
  opens until Phase 5 and deliberately so, and the brief's rule 5, which is
  self-perpetuating - it requires a parent who already has it. From a clean
  founding generation neither can ever fire. Dead code as well.

Ten Mark types, two unreachable. Rule 8.2 below seeds `estranged_from_parent`
from something a sim can actually earn. `vigilant` is seeded by rule 8.6, which
also removes the dependency on an addiction system that does not exist.

The `addiction` hole is a SYSTEMS gap, not a propagation gap, and it is not
fixed here. The intended loop is visible in the catalog: grief and foreclosure
both unlock `drinks_cabinet.drink_alone`, which is tagged `vice`, and nothing
accumulates repeated use into anything. Closing it means a fourth threat with a
foreseeable season, in the shape threats.js already enforces. Recommend
scheduling it as step 5c, after propagation, and leaving the brief's rule 7 in
the table unfired until then. Flagging, not building.

### Finding C: the table only transmits harm, so every bloodline converges

All seven shipped rules give a damaging Mark. Nothing in the table transmits
anything good and nothing anywhere reduces a child's susceptibility. Over the
100 years the Phase 1 gate demands, that has one outcome: Marks accumulate
monotonically, every branch of every family ends up carrying most of the
catalog, and the hundredth year reads the same as the sixtieth. A chronicle
whose ending is structurally fixed is the boring chronicle the brief warns about
at its single most important checkpoint.

This is a design claim, not a measurement - the harness that would prove it is
step 6. It is the reason rule 8.8 adds an upside, and it is the one rule below
that needs a new Mark type.

---

## The evaluation model, which the brief leaves undefined

Section 2.4 says "When a child is born, roll their starting Marks", then keys
the table on "household conditions during ages 0-12". Those cannot both be true.
`householdPovertyYears >= 8` and `parentDiedBefore(16)` are not knowable at
birth; a newborn's household has no history.

Proposed: TWO audits per child, and every rule declares which one it belongs to.

- `at: "birth"` - keyed on the parent Ledger as it stands at the birth tick.
- `at: "16"` - keyed on what happened during childhood. Each such rule also
  declares its window, `0-12` or `0-16`, so the brief's wording is preserved
  where it uses it. The audit runs once, at the age-16 boundary.

One childhood audit rather than two keeps the boundary count down and loses
nothing: a window is not the same thing as an audit time. A child who dies
before 16 never has the audit, which is correct.

Both audits are scheduled boundaries in the existing world loop, exactly like
threat stages, so the rolls land on identical ticks under any dt. Each roll
draws from `rng.fork("propagation/<childId>/<ruleId>")`, so adding a rule cannot
reshuffle another rule's luck - the same discipline as sim substreams.

The brief's seven map onto this as: rule 1 birth, rules 2 and 3 at 16 window
0-12, rule 4 at 16 window 0-16, rule 5 birth, rule 6 at 16 window 0-12, rule 7
birth.

## Severity, which the brief also leaves undefined

The shipped rules give `gives` and `chance` and no severity. Proposed:
transmission ATTENUATES.

- Parent-keyed rules: `childSeverity = parentSeverity * 0.7`, floored at 0.15. A
  deeply grieving parent transmits a deeper mark than a mildly grieving one,
  which is both better drama and quantitative in the chronicle.
- Condition-keyed rules: severity scales with the magnitude of the condition,
  per-rule formula given in the table.

One consequence, so it is not rediscovered later: `createMark` sets
`residue_floor: Math.min(spec.residue_floor, severity)`. An attenuated severity
below the catalog floor therefore becomes its own floor and the Mark never
decays at all. Harmless - it is inert and flat at a low value - but it means
weak inherited Marks are permanent, which is arguably the correct reading of
"nothing heals to zero" anyway.

## Foreseeability

The brief's absolute rule is that no Mark lands without a prior tick where the
player could see it coming. Propagated Marks satisfy it differently from
threats. Every input to this table - the parent's Ledger panel, household money,
poverty years - is visible on screen for YEARS before either audit. There is no
hidden roll being sprung; the player watched the cause accumulate and could act
on most of it.

Recommend: parent-Ledger and household visibility is the "before", and the
structural test asserts that every propagated Mark can name a complete causal
chain to a visible cause, rather than asserting a warning tick. Alternative if
you want it stricter: emit an at-risk moodlet during childhood for any rule
already satisfied. That is more work, adds UI, and I do not think it buys
honesty the Ledger panel does not already provide.

---

## The eight rules

Chances stay inside the band the brief's own seven use, 0.30 to 0.70. The
speculative ones sit low in it.

| # | When | Gives | Chance | Audit | New type? |
|---|---|---|---|---|---|
| 8.1 | parent has `frugal` >= 0.4 | `resentful` | 0.35 | birth | no |
| 8.2 | parent has `resentful` >= 0.4 | `estranged_from_parent` | 0.40 | 16 (0-16) | no |
| 8.3 | a parent died with an untreated illness running | `frugal` | 0.50 | 16 (0-16) | no |
| 8.4 | parent carried `chronic_illness` during childhood | `fear_of_loss` | 0.35 | 16 (0-12) | no |
| 8.5 | parent has `foreclosure` >= 0.5 | `shame_of_home` | 0.45 | 16 (0-12) | no |
| 8.6 | household took debt notices in childhood but kept the house | `vigilant` | 0.35 | 16 (0-12) | no |
| 8.7 | `householdPovertyYears` >= 3 | `frugal` | 0.25 | 16 (0-12) | no |
| 8.8 | good home, no parent Mark above 0.5 | `steadfast` | 0.40 | 16 (0-16) | YES |

### 8.1 Frugality breeds resentment

`parentHas("frugal", 0.4)` -> `resentful`, chance 0.35, at birth.
Severity: attenuated from the parent's `frugal`.

Link two of the sentence the brief sells the feature on. A parent who counts
every krone is a parent who says no, and being told no through a childhood is
the cheapest resentment there is. Note the shape: this is the first rule in the
table where a Mark that is arguably a VIRTUE transmits as damage. That asymmetry
is the good kind - it is how a family's survival strategy becomes the next
generation's grievance, and it is the most Sims-like line in the whole table.

### 8.2 Resentment becomes silence

`parentHas("resentful", 0.4)` -> `estranged_from_parent`, chance 0.40, at 16,
window 0-16.
Severity: attenuated from the parent's `resentful`.

Link three: "and now your son will not call." Also the fix for half of Finding B
- it gives `estranged_from_parent` a producer a founding generation can actually
reach, so the brief's self-perpetuating rule 5 finally has something to
perpetuate. Audited at 16 rather than at birth because estrangement is a thing
that happens across a childhood, not a condition present at delivery.

With 8.1 and 8.2 in, the full chain is producible: poverty (rule 3) -> frugal ->
resentful (8.1) -> estranged (8.2). Four generations, 0.35 * 0.40 = 14 percent
per pair once poverty seeds it, which over a century of births is frequent
enough to see and rare enough to be worth reading.

### 8.3 A death that money could have prevented

Parent died while an untreated illness threat was running -> `frugal`, chance
0.50, at 16, window 0-16.
Severity: 0.45, plus 0.25 if the household could not afford `clinic.see_doctor`
at the moment of onset. Cap 0.85.

The rule the entire money subsystem was built to make possible, and the one I am
most confident about. Step 4b already measured the contrast: a household holding
kr 12,480 defuses every illness across a century, and a household holding kr 900
loses every one after the first. This rule attaches a consequence to the poor
household's side of that measurement, and it does it the right way round - not
"your father died so you are sad", which grief already covers, but "your father
died of a thing that cost kr 800 and we did not have kr 800, so you will never
again be caught without it."

The conditional severity bonus is what makes it tragedy rather than
bereavement. Distinguishing the two requires recording affordability at onset,
which is one field on the threat.

### 8.4 Nursing a sick parent is a rehearsal for losing them

Parent carried `chronic_illness` at any point during the child's ages 0-12 ->
`fear_of_loss`, chance 0.35, at 16, window 0-12.
Severity: attenuated from the parent's `chronic_illness` at its strongest during
the window.

`chronic_illness` is reachable today - it is what an untreated illness leaves
behind - and it currently propagates nothing. A child who grows up watching an
adult decline learns that people can be taken, which is what `fear_of_loss`
already means; the brief's rule 4 gives it for a parent who actually died, so
this is the same lesson learned from a near miss, at half the chance. Cheap,
uses an existing type, keys on state that already exists.

### 8.5 The house was taken and the child knows it

`parentHas("foreclosure", 0.5)` -> `shame_of_home`, chance 0.45, at 16, window
0-12.
Severity: attenuated from the parent's `foreclosure`.

`foreclosure` is the debt threat's terminal Mark and propagates nothing today.
`shame_of_home` is in the catalog with `motive_decay: { comfort: +0.3 }` and a
social penalty, which is precisely a child who does not bring anyone home. The
brief's rule 6 gives the same Mark for a house that was merely squalid; this
gives it for a house that was repossessed. Higher chance than 8.4 because the
event is public - the brief's own warning string for the final notice is "The
house is named in it."

### 8.6 Warnings the household survived

The household entered the debt threat at least once during ages 0-12 and did NOT
end in foreclosure -> `vigilant`, chance 0.35, at 16, window 0-12.
Severity: 0.35, plus 0.15 per debt threat opened beyond the first. Cap 0.8.

The other half of Finding B: `vigilant` becomes reachable without waiting on an
addiction system nobody has built. And it is the better causal claim anyway.
Hypervigilance is what near-misses produce - a child who watched three final
notices arrive and the house survive each time learns that catastrophe is always
one month away and never quite arrives. `vigilant` carries
`motive_decay: { energy: +0.2 }` and a bias against rest, which is a sim who
does not sleep properly. That is exactly right for this cause.

Deliberately mutually exclusive with 8.5: the house was kept, or it was lost,
and the two teach different lessons. Losing it gives shame, surviving it gives
watchfulness.

### 8.7 Hardship has a gradient, not a cliff

`householdPovertyYears >= 3` -> `frugal`, chance 0.25, at 16, window 0-12.
Severity: `0.3 + 0.05 * (povertyYears - 3)`, cap 0.7.

The shipped table keys both poverty rules on `>= 8`, so poverty is binary: seven
years of it is worth nothing and eight is worth two Marks. Given that the age-12
window is only twelve years long, `>= 8` means two thirds of a childhood spent
poor before anything registers. This adds a lower tier that gives frugality
without resentment, on the reading that some hardship teaches care and a lot of
it teaches anger. Lowest chance in the table because it is the most common
condition in it.

Interacts with 8.1, intentionally: mild poverty now has a path to resentment in
the NEXT generation via frugality, even where it was too mild to cause
resentment directly in this one. That is the mechanism the brief's showcase
sentence describes, and 8.7 is what makes it start from something less than
catastrophe.

### 8.8 One rule that transmits something good

`householdEnvironmentAvg > 65` AND no parent Mark at current severity above 0.5
AND `householdPovertyYears < 1` -> `steadfast`, chance 0.40, at 16, window 0-16.
Severity: 0.4, plus 0.2 if no parent Mark above 0.3 at all. Cap 0.6.

NEW MARK TYPE. Proposed catalog entry:

```js
steadfast: {
  decay_rate: 0.001,
  residue_floor: 0.2,
  tags: ["childhood", "home"],
  effects: {
    motive_decay: { social: +0.1 },
    interaction_bias: { "any.social_positive": +0.2, "any.work": +0.15, "any.vice": -0.25 },
    unlocks: [],
  },
},
```

The answer to Finding C, and the rule I am least certain about, so it is the one
to argue with. Without something like it the table is a ratchet and a century of
it grinds every bloodline down to the same fully-marked state. With it, a
household that stays solvent and unmarked for a generation banks something, and
a bloodline can recover - which is what makes a recovery worth reading about when
it happens.

Note what it does NOT do. It does not reduce susceptibility, it does not cancel
other rules, and it is not a shield: `steadfast` is a bias, so a steadfast sim
still gets ill, still goes broke, still grieves. It makes them slightly more
likely to work and to seek people out and less likely to drink alone, which
tilts the odds of the next generation without deciding them. It also makes
`any.vice` bias two-sided for the first time, which the addiction system in step
5c will want.

Three alternatives if you dislike it:
1. Drop it and accept monotonic decline, on the argument that the demo is 100
   years and the drift may not bite inside that. Cheapest. Testable at step 6
   before committing either way.
2. Make it a genetics effect instead - temperament alleles already bias
   `trait_multiplier` per section 2.5, and a good childhood arguably belongs in
   Marks while a sunny disposition belongs in genes. Cleaner separation, but
   genes do not carry a causal chain and the chain is the payoff.
3. Keep the slot but spend it on a different upside - `dutiful` from nursing a
   sick parent, say, as a positive counterpart to 8.4.

---

## What approving this commits to

- One new Mark type, `steadfast`, unless you take alternative 1 or 2 above.
- Two new fields recorded by existing systems: whether a death had an untreated
  illness running, and whether the defuse was affordable at onset (8.3). Both
  are one field on the illness threat.
- A childhood history per sim, cheap: which threats opened during ages 0-16 and
  whether each was survived (8.4, 8.5, 8.6). An append-only list of the same
  shape as the Ledger.
- Two scheduled audit boundaries per sim, at birth and at 16.
- `addiction` stays a known hole and the brief's rule 7 stays unfired, with a
  step 5c to close it. Say if you would rather it went into step 5.

## What I need decided before writing propagation.js

1. The eight rules: approve, or name the ones to cut or change.
2. Rule 8.8 specifically: new `steadfast` Mark, or one of its three
   alternatives.
3. The two-audit model and the attenuating severity formula, both of which are
   mine and neither of which the brief specifies.
4. Foreseeability: is the visible parent Ledger the "before", or do you want an
   at-risk moodlet during childhood.
