# Decision Systems and Balance Design

> Corresponds to Chapter 5 ("Decisions") and Chapter 6 ("Balance") of *Designing Games: A Guide to Engineering Experiences*.

---

## Part I: Decisions — The Atomic Unit of Interactive Experience (Ch. 5)

### 1.1 The Essence of Decisions and "Feeling the Future"
- **Games' Unique Emotional Trigger**: Landscapes, characters, and music can evoke emotion in every medium; **only games evoke emotion through decisions**.
- **Emotion Drives Decisions, Not Pure Logic**: Purely rational choice does not exist; a trained subconscious rapidly simulates each option and emits subtle emotional signals (unease vs. reassurance). These micro-emotions drive choice and constitute the core experience.
- **Feeling the Future**: Emotion in games arises not only from *what is happening right now*, but from **what the player senses *might* happen** (standing on the 86th-floor ledge of the Empire State Building vs. a backyard garden curb: identical breeze and stance, worlds apart in terror).
  - **Design Implication**: Always account for **the branches not taken**! Compare two action games sharing identical wall-climbing and assassination tech: an open-world game projects hundreds of possible futures in the player's mind every second (rooftops, swimming, stealth kills), feeling emotionally rich; a strict single-corridor game projects only one future per second and feels hollow and dull even with identical visuals.

### 1.2 Predictability, Pre-Made Decisions, and AI Design
- **Law of Partial Predictability**: Meaningful decisions can be neither **totally unpredictable** (collapsing into blind guessing and pure reflexes) nor **100% certain** (requiring zero thought—just picking your preference).
- **Two Prerequisites for Systemic Predictability**: (1) **Consistency** (rules remain invariant across contexts so learned mental models transfer); (2) **Understandability** (complexity stays within human working-memory simulation limits).
- **Pre-Made Decisions vs. Systemic Decisions**: Purely narrative binary choices rely on hand-authored content rather than learnable mechanics; at worst, they degenerate into "guessing which branch the designer rewarded with more gold." Useful in collaborative storytelling for expressing moral identity, but never to be conflated with systemic decisions.
- **Predictability and AI**:
  - **Anti-Pattern**: Blindly chasing "smarter, more human-like" AI.
  - **Causal Law**: **The more complex and unpredictable the AI's reasoning, the less players can form plans**, stripping outcomes out of player control.
  - **Best Practice**: Design AI as a clear, consistent game mechanic (e.g., RTS soldiers executing reliable, machine-like responses so tactical counters work consistently); pursue human-like AI only when "complex social interaction with human-like characters" *is* the core experience.

### 1.3 Information Balance
**Core Lever**: Without changing a single underlying mechanic, simply tuning **how much information is hidden or exposed** dramatically improves decision quality.

| Imbalance Type | Player Behavior | Root Cause | Diagnostic Signal |
| :--- | :--- | :--- | :--- |
| **Information Starvation** | Blind guessing, pure reaction, clinging to the safest default | Hidden state, opaque rules, or forcing novices into irreversible preparation for unknown challenges | Consulting an external guide (FAQ/Wiki) suddenly makes the game much more fun |
| **Information Overload** | Optimal move is obvious at a glance, zero suspense, "smooth yet boring" | Exposing too much state or outcome data | Playtesters aren't confused or complaining, yet tension and mind-games vanish completely (an easily missed mistake) |

- **Pitfalls of Information Starvation**:
  - **The Designed-Challenge Preparation Problem**: Forcing irreversible build choices before players understand enemies or encounter ecosystems (across 6 classes in **_Mass Effect 2_**, **80% of players picked the plain Soldier**, because they could not tell how Biotics or Engineers would function in unseen levels).
  - **Fictional Opacity**: When decisions depend on exact damage, cooldowns, range, or economic numbers, stop clinging to diegetic wrapping—surface the mechanical values directly.
  - **Double Blind Spot**: Designers suffer from the "curse of knowledge" (unable to simulate novice ignorance) and emotionally resist admitting that a beloved mechanic looks impenetrable to newcomers.
- **Information Overload Fix Exemplar (*Call of Duty: Modern Warfare 2* Heartbeat Sensor)**: An always-on through-wall radar kills stealth tension; with zero changes to underlying mechanics, just two information constraints revive it—(1) **Ninja perk immunity** (an empty radar never guarantees safety, spawning a psychological game of tracking who equipped Ninja); (2) **3.5-second sweep pulse interval** (forcing players to extrapolate enemy movement during blind windows while giving skilled opponents timing gaps to flank between pulses).
- **Four Ways to Hide Information** (proving that even "perfect-information games" still conceal information):
  1. **Incomplete state** (hole cards in *Poker*);
  2. **Future causal complexity** (a *Chess* board is completely open, yet combinatorial explosion 3+ moves ahead naturally conceals the future);
  3. **Other minds' internal state** (an opponent's plans, fears, and blind spots—the crown jewel of multiplayer games);
  4. **Speed / Human perceptual latency** (the brain takes roughly 0.1 seconds to process input, so information arriving in the final fraction of a second is functionally hidden—as in simultaneous punches or split-second peek duels).
- **Information Balance Evolution Exemplar: 200 Years of _Poker_**: 20-card single-round poker (severe information starvation, pure luck) → 52-card draw poker → Stud poker (3 face-up cards per player, **overcorrecting into information overload**, where visible cards often lock in the outcome outright) → **Texas Hold'em (shared community cards + 2 private hole cards), hitting the golden sweet spot of Information Balance**.

### 1.4 Two Problematic Information Sources
1. **Fictional Ambiguity**: The fiction implies far more interactions than the mechanics actually support (Can you eat the roast turkey on the table? Sell it? Use it as bait?). *Counter-example*: Classic adventure-game moon logic ("stick + string + mud = disguise mask") ignoring thousands of sensible solutions and forcing exhaustive click-everything brute force. **Fix: Build puzzles from clever combinations of clear, consistent foundational mechanics (as in *Super Mario*).**
2. **Metagame Information**: Prior knowledge players bring from outside the game (genre tropes, studio style, production budget, the quiet confidence that "the designer won't let me soft-lock"). Often triggers **information overload** (a horror game insists ammo is scarce, yet players feel sure a supply box sits around the next corner).
   - **Standard response**: Adjust pacing to work with metagame constraints;
   - **Subversive response**: **_System Shock 2_** ruthlessly strips away every safety net (you truly can run out of ammo and soft-lock), trading safety for visceral helplessness and dread (high risk—use only when the core emotional payoff outweighs the cost).

### 1.5 Decisions and Flow (The Leaky Teacup Model)
The player's brain works like a **Leaky Teacup** with a hole in the bottom, and decisions pour in like water: when it runs dry, **flow breaks (flow gaps)** appear; when it overflows, **decision overflow** hits.
- **5-Tier Decision Spectrum (Decision Scope)**:
  1. **Non-decision**: Habitual, mechanical actions that **generate zero flow**;
  2. **Quick / Snap decision (<1 second)**: Strikes, dodges, reloads—the primary flow engine of action games;
  3. **Strategic decision (1–5 seconds)**: Weighing positioning, counters, gear, and recent history;
  4. **Deep decision (10+ seconds)**: Long-term planning and opponent mind-reading—achievable only by the most elegant systems;
  5. **Impossible decision**: Overload degenerating into blind clicking, destroying flow.
  - **Law of Skill Relativity**: As mastery grows, the same decision shrinks down the ladder: `Impossible → Deep → Strategic → Quick → Non-decision`; **the skill ceiling is the moment the game's largest decisions shrink into non-decisions**.
- **Eliminating Flow Gaps (Flow Breaks)**: Any thought-free void from 1 second to 1 hour (ability downtime, flashy UI transitions, unskippable animations, total hard stuns) shatters flow.
  - **Replace Total Hard Lockouts with "Degraded Control Interference"**: Full stuns = forced flow gaps that infuriate players. Superior alternatives: *Modern Warfare 2* stun grenades (slowed movement and blurred vision while aiming and shooting stay live), inverted-control curses, or *Counter-Strike* flashbangs (full whiteout screen while players can still move and shoot using map memory and audio cues).
- **Turn-Based Pacing Polar Traps**: Too many trivial micro-decisions → **Micromanagement**; a single oversized decision → **Analysis Paralysis**.
- **Decision Variation**: Never remain locked at one intensity or one theme (sustained low intensity = boredom; sustained peak intensity = exhaustion). **Pre-prototype self-check technique: Second-by-Second Real-Time Mental Simulation** (spend a full 5 real-time minutes walking mentally through 5 minutes of clicks, loading screens, and transitions second by second—exposing hidden flow gaps that mental fast-forwarding skips over).
- **Classic Pacing Exemplar (*Counter-Strike* `de_aztec`: Bob vs. Alice)**: Pre-round long-horizon strategic planning → low-intensity flanking march breather → kill-feed update (enemy sniper killed + fallen teammate's AK-47 dropped) triggering a 0.5-second strategic pivot → ambush forcing a 0.2-second instinctual decision under speed-hidden information → high lethality naturally compresses peak-intensity gunfights under 10 seconds to prevent mental exhaustion → between-round recovery. (*Note: long post-death spectating remains a flow-gap weakness.*)

---

## Part II: Balance — The Lever for Fairness and Depth (Ch. 6)

### 2.1 Redefining Balance: A Tool, Not an End
Balance spans both **numeric tuning** (health, cost, speed) and **structural rewrites** (adding or removing shields/abilities). It serves two distinct purposes (while never undermining fictional believability, cross-level consistency, or core game feel):
1. **Fair Balance (Fairness)**: Eliminates first-mover or faction advantages so victory genuinely reflects player skill. Symmetric games are inherently fair; asymmetric games demand careful tuning. *Third path — deliberate unfairness*: Appropriate for historical re-enactment campaigns or chaotic social fun (*Cosmic Encounter*: "Fairness isn't fun!").
2. **Depth Balance (Depth)**: Keeps competing choices so closely matched that even experts struggle to call the winner at a glance (e.g., a sword's instant burst vs. a fireball's damage-over-time crossing around "will this fight exceed 30 seconds?", forcing players to forecast combat duration).
   - **Critical Correction — Balance _Strategies_, Not _Tools_**: Comparing a sword and fire in isolation is meaningless; a **Strategy** is a complete plan tailored to a specific situation and opponent, combining multiple tools and contingency branches.

### 2.2 Strategy Degeneration (Degenerate Strategies) and the "Number of Viable Strategies" Fallacy
- **Degenerate Strategies (Strategy Degeneration)**: One strategy or combo clearly dominates every alternative, instantly killing decision interest (from a trivial invincible "Chuck Norris" unit to emergent exploits like *The Elder Scrolls III: Morrowind*'s infinite alchemy-intelligence loop or the NBA's "Hack-a-Shaq" tactic). Players outwardly hunt for the strongest way to win while inwardly hating degenerate tactics that hollow out depth.
- **The "Number of Viable Strategies" Fallacy**: **"More viable strategies = deeper game" is false!**
  - Expanding *Rock-Paper-Scissors* to *Rock-Paper-Scissors-Lizard-Spock* (3 → 5 choices) adds zero depth—only memorization burden;
  - *Texas Hold'em* frequently presents **only 2 choices (call vs. fold)** yet offers fathomless depth.
  - **Rule: Once you have ≥2 evenly matched strategies, depth comes from *deepening the complexity of the tradeoff between them*, not from blindly multiplying options.**

### 2.3 Target of Balance: Explicitly Selecting Your Target Skill Tier
Different skill tiers can access different strategy sets, making it **virtually impossible to achieve perfect balance for every skill tier simultaneously**:
- *Tic-Tac-Toe* (suspenseful for young children, solved/degenerate for adults); *StarCraft II* early rushes (unstoppable/degenerate in novice lobbies, yet defender-favored in pro matches).
- **Mandatory Strategic Decision**:
  - **Targeting Top Competitive Players** (*StarCraft II*, *Counter-Strike*, *Street Fighter II*): Accept novice-lobby imbalance and prepare to pay a steep tax (ruthlessly cutting cool ideas, prolonged pro playtesting, years of ongoing patches).
  - **Targeting Mid/Low-Tier or Narrative Exploration Players** (*BioShock*'s proximity-mine barrel one-shotting Big Daddies, *Morrowind*'s alchemy loop): Across a 10-hour campaign or exploration sandbox, expert cheese exploits do little harm—invest studio resources into worldbuilding and narrative instead of over-balancing.

### 2.4 Five Practical Balancing Methods
Balancing is notoriously difficult due to severe nonlinear coupling (Dietrich Dörner's **Rubber-Band Chess metaphor**: every piece is tethered to the others by rubber bands, all hidden in fog). Apply five practical methods:
1. **Maximize and Lock Core Identity; Balance Only via Secondary Attributes**: Identify each element's core fantasy (jetpack = fly fast and far; artillery cannon = extreme range), **push it to the max and lock it**, then tune through secondary knobs—cost, weight, noise, visibility, disabling sidearms, exploding when shot, or adding shields—preserving sharp identity and a wide strategic space.
2. **Kill Your Darlings Decisively**: If a mechanic cannot be balanced without gutting its core fun, cut and redesign it cleanly instead of bolting on ugly special-case patches (*Case study: StarCraft II's Thor*—originally built on the battlefield, field-repairable, with sluggish turn speed, creating unstoppable mass pushes alongside helpless kiting by tiny units; Blizzard cut the cool gimmick and rebuilt it as a standard Factory unit).
3. **Suppress Knee-Jerk Fixes; Protect "Implicit Goals"**: Reflexive whack-a-mole patching acts like pressing bubbles under a sticker—loud problems grab all attention while quietly working healthy systems (**implicit goals**) suffer collateral damage from hasty changes. Step back and trace global ripple effects before editing.
4. **Create "Turn It Up to 11" (Nigel Tufnel) Moments**: Balance ≠ flat tedium (a coin flip is perfectly balanced and utterly dull). Great strategy spaces are terrains of high peaks and deep valleys. Periodically let the team run wild "Red-Bull-fueled 18-year-old geek" experiments (10× speed, 100-foot jumps, team-wide invulnerability bubbles)—most get scaled back, yet a few leave behind rare signature peaks.
5. **Mine Playtest Experiences (Not Fix Suggestions) → Build a Mental System Model**: Playtesters' proposed fixes are usually bad ("delete the rifle"), yet their experiential clues are priceless. Observe silently → ask non-leading follow-ups → infer the real root cause (aim assist? ammo economy? unclear UI?). One test is an isolated case; **accumulating 10–20+ diverse playtests crystallizes a "mental system model" spanning hundreds of causal links inside the designer's mind**, enabling holistic balance decisions rather than reactive patchwork.
