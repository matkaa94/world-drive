# Multiplayer, Game Theory & Yomi

> Maps to *Designing Games*, Chapter 7: "Multiplayer."

---

## 1. Game Theory for Game Designers

### 1.1 Storming an Empty Castle vs. Duel of Minds
- **Single-Player (Storming an Empty Castle)**: Cracking a static rule system — the castle walls never try to predict your intentions.
- **Multiplayer (Storming a Heavily Defended Castle)**: **Two intelligent minds anticipating, countering, and deceiving one another.** Victory no longer comes from building a bigger battering ram, but from reading habits, assumptions, information, and stratagems.
- **Scope Boundary — Whole Game vs. Strategy Interaction**: Never try to model an entire game with game theory; apply it surgically to **atomic strategy interactions** (e.g., strike/block/throw in fighting games, penalty-kick direction choices, two-door shack engagements).

### 1.2 Payoff Matrix & Nash Equilibrium
Game theory spans zero-sum competition, pure cooperation, and mixed-motive (coopetitive) interactions:

1. **Siege Game (Asymmetric Zero-Sum)**: Attacker `{Battering Ram on the Gate, Sappers Breaching the Wall}` vs. Defender `{Archers on the Wall, Boiling Tar at the Gate}` → neither side has an unconditionally optimal choice; victory hinges entirely on prediction and deception.
2. **Stag Hunt (Mixed-Motive Trust)**: Thag and Blarg independently choose `{Hunt Stag, Hunt Rabbit}`: both hunt stag = both feast; one hunts stag while the other hunts rabbit = the stag hunter starves while the rabbit hunter eats a little; both hunt rabbit = both eat a little.
- **Nash Equilibrium Definition**: A strategy combination in a **Payoff Matrix** where **neither player can earn a higher payoff by unilaterally changing their own strategy**.
  - Note: Stag Hunt has **two pure Nash equilibria** — "both hunt stag (optimal)" and "both hunt rabbit (suboptimal yet stable, because switching alone to stag hunting leads to starvation)."
- **Three-Tier Quality Ladder of Game-Theoretic Structures**:
  1. **1 Pure Nash Equilibrium = Design Failure**: All rational players inevitably converge on a single dominant move, leaving zero strategic or mind-game space.
  2. **Multiple Pure Nash Equilibria** (Stag Hunt): Viable — creates trust and coordination tension, though room for improvement remains.
  3. **0 Pure Nash Equilibria** (Siege, Rock-Paper-Scissors, Matching Pennies): **Gold Standard** — whenever you know the opponent's move, a decisive counter exists, maximizing prediction, deception, and psychological manipulation.

### 1.3 The Only Two Pure Zero-Nash Skeletons: Rock-Paper-Scissors & Matching Pennies
Expanding to extra symbols (such as "Rock-Paper-Scissors-Lizard-Spock," where each item beats two others) is pure **structural bloat**: 3 options already eliminate pure Nash equilibria, so extra choices add memorization cost without deepening the game.

| Skeleton Pattern | Applicable Game Type | Structure | Classic Examples |
| :--- | :--- | :--- | :--- |
| **Rock-Paper-Scissors (RPS)** | **Symmetric games** (both sides share identical action sets) | 3-element cycle ($A > B > C > A$) | Fighting games: `Block > Strike > Throw > Block`; Strategy: `Pikemen > Cavalry > Archers > Pikemen` |
| **Matching Pennies** | **Asymmetric games** (2 roles, 2 options each: one seeks to match, the other to mismatch) | Cross-role 4-state cycle | Siege game; FPS two-door shack defense; WWII naval mines vs. minesweepers; ***StarCraft II* TvZ** |

- **Exemplar: *StarCraft II* Terran-vs.-Zerg 4-Unit Matching Pennies Engine**: Terran `{Marine, Siege Tank}` vs. Zerg `{Baneling, Mutalisk}` — `Mutalisk > Siege Tank` → `Marine > Mutalisk` → `Baneling > Marine` → `Siege Tank > Baneling`. A minimalist 4-unit loop sustains hundreds of hours of non-repetitive, world-class esports competition.

### 1.4 Pure vs. Mixed Strategies
Games with zero pure Nash equilibria still possess a **mixed-strategy Nash equilibrium**: randomizing moves at exact probabilities so the opponent cannot exploit any bias.
- **Soccer Penalty Kick Empirical Case** (125 mph shot, ~0.2 s flight time, forcing the goalkeeper to dive early = asymmetric Matching Pennies):
  - Kicking to the natural/strong side: **63.6%** goal rate when guessed right / **94.4%** when guessed wrong; kicking to the weak side: **89.3%** when guessed wrong / **43.7%** when guessed right.
  - *Precondition*: Scoring on the strong side when guessed right (63.6%) must stay lower than scoring on the weak side when guessed wrong (89.3%); otherwise, always kicking strong degenerates into a pure Nash equilibrium.
  - *Optimal Mix*: Kick strong side **59.7%** of the time and weak side **40.3%** → regardless of which way the goalkeeper dives, expected scoring probability holds steady at **74.0%** (if the kicker greedily favors the strong side at 65%, the goalkeeper can dive strong every time and cut the scoring rate to **72.6%**). Real-world league statistics confirm that human players intuitively converge near this mathematical optimum.
- **Math-Free Intuition Rule**: **At a mixed-strategy Nash equilibrium, the expected payoffs of all viable options are strictly equal.** Use this directly as a tuning check for asymmetric options.

---

## 2. Yomi (Mind-Games)

### 2.1 Definition & Architecture
- **Yomi** (borrowed by fighting-game designer David Sirlin from the Japanese term for "reading" the opponent's mind): securing an **advantage beyond pure game-theoretic mathematics** by anticipating opponent intent, bluffing, and laying traps.
- Rock-Paper-Scissors and Matching Pennies are merely the bare skeleton — pure coin-flipping is not engaging. What truly ignites emotion are the **Fuzzy Boundaries** layered atop the skeleton, allowing a human brain rich in geometry, spatial intuition, emotion, and interpersonal insight to beat raw math.

### 2.2 The 5 Fuzzy Boundaries That Generate Yomi
1. **Continuous Strategy Blending (Fluid Strategy Space)**: Replace rigid discrete binary picks with infinitely tunable blends. Example: in *StarCraft II*, Terran can glide smoothly between `15 Marines + 1 Siege Tank` and `8 Marines + 5 Siege Tanks`, forcing Zerg to estimate the lowest-cost `Baneling + Mutalisk` counter-ratio on the fly → **pushes the skill ceiling toward infinity**.
2. **Context-Shifting Complex Payoffs**: True payoffs shift dramatically with match state and cannot be reduced to neat integers, forcing players not only to estimate payoffs, but to anticipate *how the opponent will misestimate them*.
   - *Five Contextual Multipliers in StarCraft II*: (1) **Cost asymmetry** (trading cheap Marines for expensive Mutalisks is hugely profitable); (2) **Strategic stakes** (Siege Tanks sieged outside a main base vs. a mid-map skirmish); (3) **Spatial formation** (splitting Marines counters Banelings yet invites Mutalisks; clumping does the reverse); (4) **Critical-mass inversion** (a massive Marine force guns down a few Banelings before contact; a large Mutalisk flock deletes a handful of Marines with zero losses); (5) **Player specialization bias & emotional interference** (panicking after losing an expansion, or greedily chasing Mutalisks and abandoning Siege Tanks — top players compete not only on logic, but on **emotional self-control**).
3. **Psychological Randomness (Humans Cannot Generate True Randomness)**: Even a \$50,000 World Rock-Paper-Scissors Championship remains a game of skill because the human brain is full of probabilistic biases (over-alternating 0/1 sequences, resisting consecutive repeats). Sharp players read tiny tendencies like 35% vs. 33.3% and punish them.
4. **Information Acquisition / Denial / Deception**:
   - **Information Acquisition**: scouts, teammate callouts, listening for footsteps, heartbeat sensors, Terran Scanner Sweep;
   - **Information Denial**: sniping scouts, smoke grenades, jammers, concealing pocket strategies early in a tournament (metagame secrecy);
   - **Information Deception**: explicit abilities (hallucinated units) + **emergent deception via ordinary mechanics** (opening a door while vaulting through a window; deliberately building a Starport inside enemy scouting vision to bait anti-air overinvestment);
   - **Multi-Layered Bluffing**: pretending not to know information you already hold, or feigning a read on the opponent — impossible to hard-code reliably, yet naturally emergent from rich foundational information tools.
5. **≤4-Player Local Engagement Isolation (Cognitive Cap)**: Modeling the minds of 2–3 opponents already taxes working memory; **beyond ~4 active opponents, Yomi breaks down**, collapsing into pure mechanical reaction.
   - **Solutions for Large-Scale Multiplayer**: (1) **Hard isolation** (*World of Warcraft* carves 4-player dungeons and 1v1 duels out of millions of players); (2) **Natural spatial isolation** (16–32-player FPS maps subdivide combat into distinct rooms and corridors so any single firefight focuses on only 2–3 players).

### 2.3 Case Study: *Call of Duty: Modern Warfare 2* Two-Door Shack (Carol vs. Dave) & the High-Lethality Law
- **Mechanical Amplification**: Carol holds a two-door shack after line of sight breaks → the underlying "watch Door A vs. Door B" Matching Pennies skeleton explodes through fuzzy boundaries into multi-dimensional mind-games:
  - *Stay inside*: hard-hold the near door | read elapsed time and switch doors once Dave fails to appear (**time itself is information**) | sweep aim back and forth between both doors (faster spotting at the cost of accuracy) | strafe indoors to dodge shots (lower accuracy + **gives away footsteps**).
  - *Push out*: if Carol collides with Dave → **Yomi ends immediately**, and the duel hinges on whether Dave pre-aimed that doorway; if not → flank behind him (beats a slow push, loses to a fast push-through-and-turn) or disengage completely (beats a slow push, loses if read and picked off from afar).
- **The High-Lethality Law (Matching Lethality / TTK)**:
  - **High Lethality / Low TTK (1–2 shots to kill)**: A rear ambush kills the opponent before they can turn around → decisive choices occur **while line of sight is broken** (critical hidden information exists → breeds deep **Yomi**).
  - **Low Lethality / High TTK (25 shots to kill)**: First-strike ambushes barely dent the target → off-screen scheming loses value → combat shifts to sustained aiming and dodging after visual contact (strong pure mechanical skill, **minimal Yomi**). Tune lethality (TTK) to match the desired balance of Yomi vs. mechanical execution.

---

## 3. Destructive Player Behavior

In single-player games, "desk-jumping" affects only the player doing it; in tightly coupled multiplayer games, one disruptive player can shatter the experience for everyone. Two primary root causes:

### 3.1 Goal Divergence & Griefing
- **Soft Divergence**: *Call of Duty*'s Capture the Flag permanently records personal K/D ratio, tempting players to ignore the flag and farm kills.
- **Hard Divergence**: A lone wolf in *Left 4 Dead* sprints ahead and abandons three teammates; mid-match AFK players or disconnects.
- **Griefing**: Taking pleasure in ruining others' experience (blocking spawn doorways, team-killing, casting Water Walking on a diving teammate in *World of Warcraft* so they die on impact). Anonymity + zero exit cost strip away real-world social restraints.
- **6 Design Countermeasures**:
  1. **Align official objectives with intrinsic gratification**: make winning the real match objective the best path to prestige, stats, and excitement;
  2. **Increase team size to dilute disruption**: losing 1 player breaks a 2-player squad, whereas a 12-player team can absorb it;
  3. **Seamless AI takeover & drop-in backfill** (*Left 4 Dead* hands control to an AI bot the instant a player leaves until a new human seamlessly takes over);
  4. **Physical/mechanical hard defenses**: provide multiple spawn exits to prevent door-blocking; grant safe zones monster immunity to stop mob-kiting massacres;
  5. **Prioritize via the "Griefer Fun × Victim Cost" matrix**: crush "high-fun × high-damage" exploits decisively; avoid crippling core mechanics over "zero-fun / low-damage" edge cases (e.g., rage-quitting an RTS simply hands the opponent a win);
  6. **Fallback enforcement layer**: vote-kicking (even though it disrupts flow) and active admin/GM moderation as a last resort.

### 3.2 Skill Disparity
Fundamentally a special case of Goal Divergence: novices want low-pressure learning while veterans crave high-intensity competition → spawns rookie harassment, veteran boredom, and frustration.
- **5 Design Countermeasures**:
  1. **Lower the skill floor with graceful onboarding**;
  2. **Skill-based Matchmaking**;
  3. **Structured solo buffer period** (*World of Warcraft* opens with several hours of solo quests so players master controls before entering group dungeons);
  4. **Real-time contextual prompts** (*Left 4 Dead* highlights "Rescue pinned teammate" in real time, letting poor-aim novices deliver high tactical value);
  5. **Decouple tightly coupled failure — "Share Victories, Don't Share Failure"**: naive co-op designs assume synchronized high-skill squads and collapse in pickup lobbies; *Halo: Reach* team modes let individuals fight effectively alone while naturally converging into organic 2v1/3v1 local teamwork — **multiplayer systems must be engineered to survive chaos, disconnects, and uneven skill**.
