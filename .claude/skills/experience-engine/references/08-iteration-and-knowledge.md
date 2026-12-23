# Planning, Iteration, Knowledge Creation & Dependencies

> Maps to *Designing Games: A Guide to Engineering Experiences* — Part III Introduction ("The Problem of Assumptions"), Chapter 11 ("Planning and Iteration"), Chapter 12 ("Creating Knowledge"), and Chapter 13 ("Dependencies").

---

## 1. The Problem of Assumptions & the "Busy Fool" Trap

### 1.1 Why Strong Teams Still Fail Repeatedly
- **The Busy Fool**: Execution-level errors (crashed code, ugly art) deliver immediate negative feedback that triggers fast correction. **Process-level errors** (solving nonexistent problems, polishing features destined to be cut, building when you should be testing, miscommunicating intent) paradoxically create a short-term sensation of control and accomplishment—like being stung by an anesthetizing predator in a dark forest, whose damage erupts only months or years later, severing cause-and-effect learning.
- **Core Principle**: Great game development processes **never rely on superhuman foresight or willpower**. Like the legal system and the scientific method, they **minimize the cognitive demands placed on designers**—replacing grand paper prophecies with small, humble, frequent loops verified against reality.

### 1.2 Two Toxic Categories of Process Assumptions

| Assumption Source | Mechanism | Typical Game-Dev Pitfalls | Corrective Discipline |
| :--- | :--- | :--- | :--- |
| **Borrowed Assumptions** | Importing terminology and phase divisions from film, architecture, or traditional software silently smuggles in their hidden premises. | • **Film terminology**: Pre-production / Production / Post-production, Director, Producer, First Draft. Film splits into three phases solely to compress an astronomically expensive live-action shoot; games have no sharp mid-project cost spike, so copying these labels subtly instills the false belief that design must be locked upfront.<br>• **Architecture / software terminology**: Fixed blueprints, Beta, Junior Designer. | Audit every inherited term and milestone: strip out hidden premises, and **decisively discard any term whose false assumptions outweigh its useful ones**. |
| **Innate Assumptions (Cognitive Biases)** | Evolutionary intuitive shortcuts that severely misfire inside complex interactive systems. | • **Halo Effect**: Conflating independent dimensions (gorgeous art makes controls *feel* tighter; an ugly greybox makes great mechanics seem broken), masking system tradeoffs behind black-and-white preference.<br>• **Loss Aversion**: Fearing loss more intensely than valuing an equivalent gain → clinging to sunk costs and refusing to cut failed designs.<br>• **Availability Heuristic / WYSIATI ("What You See Is All There Is", Daniel Kahneman)**: Treating the tiny slice of visible evidence as the entirety of reality (e.g., a balance designer aggressively tuning the 1 bug just seen while ignoring 99 unseen problems). | Accept that rationality alone cannot erase bias; **install process-level counterweights** (rapid iteration, multi-tester sample size, silent observation, greybox decoupling). |

---

## 2. Planning vs. Iteration

> **Dietrich Dörner's Soccer Coach Parable**: No coach would script a striker to cut inward at 22° in minute 6 and shoot at a 10° elevation from 17 meters after pre-calculating the humidity of dust on the cleats—yet in highly dynamic game development, teams routinely author 200-page design bibles attempting the exact same feat.

### 2.1 Underplanning vs. Overplanning

| Dimension | Underplanning | Overplanning |
| :--- | :--- | :--- |
| **Typical Symptoms** | Brief kickoff meeting, then everyone charges off solo → frame rate drops to 10 fps, zero market positioning, clashing styles stitched into a Frankenstein hybrid, followed by six months of frantic crunch and sweeping cuts before ship. | Months spent authoring a 200-page "perfect design document" → slow jigsaw-puzzle implementation → total collapse on the first playable test → trapped in a lose-lose choice between scrapping cherished docs or ignoring genuine emergent bright spots. |
| **Core Costs** | 1. **Avoidable rework**: Building dead-end work that could have been cheaply eliminated on paper.<br>2. **Team coordination breakdown**: Technical incompatibility (memory/asset spec clashes) + creative incompatibility (narrative, mechanics, and art fighting one another).<br>3. **External coordination paralysis**: Marketing campaigns (scheduled months ahead), investors, hiring, retail distribution, and player expectations lose all footing. | 1. **Direct time sink**: Massive effort burned on writing, arguing over, revising, and pitching documents instead of building.<br>2. **Cost of cutting**: Overturning approved docs burns political capital, sparks conflict, and drains morale.<br>3. **Illusion of certainty (most lethal)**: Paper plans masquerade as commitments, luring downstream teams to build atop unverified assumptions. Changing jump height from 10 feet to 15 feet cascades through 11-foot walls, enemy AI, animations, and puzzle scripting. |

- **Root Cause**: Game design stands apart from most modern creative work because it operates under **extreme planning uncertainty**. As *Civilization IV* lead designer Soren Johnson observed, being a game designer fundamentally means being wrong continuously.
- **Classic Evolution Cases (Impossible to Pre-Plan on Paper)**:
  - ***Halo***: Began as a top-down real-time strategy game; pulling the camera closer transformed it into an FPS while bequeathing its signature DNA of vehicle combat, sweeping battlefields, and large-scale multiplayer battles.
  - ***BioShock***: Morphed from a sci-fi spaceship → a mutant-filled Nazi bunker → years of exploration before discovering the underwater Art Deco dystopia of Rapture and its Objectivist themes.
  - ***The Sims***: Started purely as an architectural house-building and furniture-arranging toy; only when Will Wright dropped a simulated person inside did social life simulation emerge as the real magic.

### 2.2 Iteration Loops & Multi-Scale Cadence
- **Waterfall Linear Model**: `Plan → Build → Test` (doomed to fail under high uncertainty).
- **Iterative Loop Model**: `Plan → Build → Test → Re-plan ...` (replaces blind long-range forecasting with high-frequency reality checks, validating macro structure before polishing details).
- **Standard Production Progression Cadence (Example: an FPS Combat Level)**:
  1. **0–1 Hour (Ugly First Playable Prototype)**: Skip deep upfront analysis; block out terrain, cover, and enemies in greybox immediately, launch it, and play it—replacing mental fantasy with real tactile feel.
  2. **Early Radical Pivots (3–8 iterations, <1 hour each)**: While everything remains cheap greybox, tear down and rebuild boldly (sniper tower → bridge → minefield → trenches → artillery emplacement).
  3. **Structural Convergence (2–3 hours per iteration)**: Core layout locks in; edits narrow from swapping whole structures to nudging cover pieces and pillars.
  4. **Early Art Feasibility Sync**: Keep the level in greybox, but involve level artists early to review silhouettes, theming, and technical feasibility so late rework is avoided.
  5. **Beyond Self-Testing → External Observation Playtests (10–20 iterations over 2–3 weeks)**: Bring in fresh eyes under silent observation, batch fixes every half-day, and tune across diverse playstyles and skill tiers.
  6. **Art Integration & Re-Testing (multi-day iterations)**: Once real art replaces greybox, **you must re-test**—lighting, silhouettes, and visual noise can radically alter gameplay readability without changing a single rule.
  7. **Final Polish & Integration**: Replace placeholder text with voice acting, add SFX and music, layer environmental storytelling, polish narrative beats, and execute QA cleanup.

### 2.3 The 5 Iron Laws of Planning Horizons
A **Planning Horizon** is how far ahead you plan before subjecting your assumptions to the next real-world playtest:
1. **Derivative / Sequel / Port Games → Longer Horizon**: Resting on already-validated knowledge (established sequels, ports) supports deeper upfront planning.
2. **Original Games → Ultra-Short Horizon**: Original mechanics, fiction, and interfaces tangle into a dense web of uncertainty; plans stretching beyond a week are routinely overturned on day 2 (keep early horizons to ≤1 day).
3. **Gradually Lengthens as the Project Matures**: Early development stands on quicksand (hours/days); late development rests on a hardened foundation with mostly asset production and defect lists remaining (months).
4. **Lower Testing Cost → Shorter Planning Horizon**: If you can build and playtest an idea in 15 minutes, never spend an hour debating it on paper. **The real value of great development tools is not raw production speed—it is collapsing the cost of testing and emboldening experimentation.**
5. **Conceptual Leaps Require Temporarily Longer Horizons (Escaping "Hill-Climbing" Local Optima)**: Pure micro-iteration behaves like a blind hill-climber—efficiently reaching the top of the current local hill (optimization), yet unable to cross a valley to scale a taller distant mountain (radical redesign). Executing a paradigm leap requires deliberately tolerating a medium-to-long-term risky horizon.

### 2.4 Why Teams Always Overplan (The 5 Over-Planning Biases)

Even smart teams routinely overplan because **WYSIATI** hides unknown unknowns while five deep biases reinforce paper certainty:

| # | Root Cause / Bias | Mechanism & Empirical Evidence | Early Warning Sign |
| :--- | :--- | :--- | :--- |
| 1 | **Cultural Habits** | Industrial and academic conditioning preaches "plan thoroughly before acting." That fits Hoover Dam (it will not morph into a skyscraper mid-build), not original games. | Leadership equates thicker documents with rigor and professionalism. |
| 2 | **Innate Overconfidence / Planning Fallacy** | In **90% confidence interval quizzes** and Steve McConnell's estimation studies, **<1% of professional estimators hit 9/10, while >90% hit ≤5/10**. **Empirical Calibration Rule: when a designer has 90% confidence a paper design will work, its actual hit rate is roughly 30%.** | After reading a polished GDD, the whole team feels the design is a sure thing. |
| 3 | **Therapeutic Planning** | Producing elaborate long-term plans to calm **emotional anxiety** under uncertainty and avoid seeming unprofessional—treating anxiety rather than product risk (as Nassim Taleb notes, have a drink to relax instead of making forecasts). | An anxious milestone review immediately spawns a granular 12-month roadmap. |
| 4 | **Group Planning Bias** | Group social instincts favor confident, forceful "Bob" (assertive yet frequently wrong) and penalize cautious, probabilistic "Alice" (honestly calibrated yet perceived as indecisive). Because game feedback loops take years, reality rarely corrects Bob in time. | Whoever speaks with the most certainty wins meetings; saying "we have to test it to know" reads as incompetence. |
| 5 | **Hindsight Bias** | Shown by **Baruch Fischhoff's 1972 Nixon-to-China study**: the brain retroactively edits memory, smoothing chaotic, winding history into a neat linear fairy tale where everything looked predictable—tricking postmortems into prescribing tighter upfront specs next time. | "Last project was a mess; this time we're locking down the full design doc upfront." |

### 2.5 Silent Observation Playtesting Protocol
- **Scope Boundary**: Playtesting validates **whether the design creates the intended experience** (clarity, difficulty, pacing, balance, degenerate strategies, narrative comprehension); it is neither QA (bug hunting) nor focus groups (marketing interviews).
- **Bad Playtesting Is Worse Than None**: Flawed setups generate **false confidence** (e.g., testing a multiplayer FPS only during pizza-fueled office LAN nights with coordinated coworkers hides the fatal flaw that casual online strangers will never cooperate).
- **Five Field Rules of Playtesting**:
  1. **Self-Testing**: Essential for the fastest earliest loops (pacing, flow, glaring snags), but quickly hits a wall due to the designer's "curse of knowledge."
  2. **Silent Observation Testing**: Sit behind and slightly off to the side in the tester's blind spot, and **enforce absolute silence**—no explaining, no sighing, no chuckling, no hinting. Reply to every question with one polite stock line: *"Sorry, I can't answer that."* (The second you reach over to press a button for a player stuck for 15 minutes, you stop testing your game and start testing "your game shipped with a live designer coach.")
  3. **Choosing Testers (Stratification by Familiarity)**: Match tester familiarity precisely to the target question:
     - **Kleenex Testers (Disposable True Novices)** → Test onboarding friction, tutorials, and first impressions.
     - **Expert Testers (Dedicated High-Skill Cohort)** → Test late-game depth, competitive balance, and degenerate strategies.
     - **Mid-Core Testers (Mid-Familiarity Colleagues)** (know core controls, fresh to this specific level) → Simulate mid-to-late-game players entering a new encounter.
     - **Audience Profile Fit**: Match age, gender, cultural background, and genre familiarity to the real target audience.
  4. **Test Scale (Countering WYSIATI)**: Never overhaul a design off a single tester ($N = 1$). Your goal is turning the designer's single-track mental script into a **probability map across diverse player paths**. Narrow mechanics need ~2–3 testers, FPS encounters ~6–12, and open sandboxes even more. **Stopping Criterion: stop when fresh testers keep reproducing already-observed behaviors and cease generating new surprises.**
  5. **Questioning Techniques**:
     - Avoid leading questions (❌ *"Did you see the door on the left?"* — spoils the test and invites face-saving *"Yes, I saw it"*).
     - Use open memory recall (✅ *"Tell me everything that happened during your session?"* — exposes what truly registered versus what went completely unnoticed) and neutral motive probes (✅ *"Tell me why you chose that route?"* — distinguishes "saw and rejected" from "never saw at all").
     - Maintain a warm, grateful, non-defensive demeanor throughout.

### 2.6 Greybox Discipline & Premature Production
- **Greybox Definition**: Validate gameplay with minimum-cost functional placeholders—whitebox geometric levels, bare-bones button UI, static slide/popup cutscenes, synth SFX, text/TTS voice lines, blocky composite enemies (roughly **1/100th** the cost of final assets).
- **Boundaries of Greyboxing (What Cannot Be Greyboxed)**: When audiovisual aesthetics *are* the primary emotional engine (e.g., *Limbo*, *Flower*), greyboxing strips out the core experience; mechanics-driven games (*Counter-Strike*, *StarCraft II*) thrive in greybox.
- **Anti-Pattern — Premature Production**: Investing in final art or voice acting before capturing the next round of gameplay test data. It buys fleeting vanity in executive demos while spiking change costs and **fossilizing broken core mechanics inside expensive art** nobody dares discard. **Iron Law: defer polish as long as possible; add art only when it is needed to unlock fresh playtest data.**
- **Evaluating Greyboxes**: Reading rough prototypes is a trained skill; untrained reviewers succumb immediately to the **Halo Effect** (rejecting great gameplay because the boxes look ugly). Curate who reviews greyboxes, and when necessary build a tightly scoped visual-target slice exclusively for key decision-makers.
- **The Script Metaphor**:
  - ❌ False Analogy: Film script = Game Design Document (GDD).
  - ✅ **True Analogy: Film script = Playable Greybox Prototype**. A screenplay captures concrete *events*, asking the human mind only to imagine visuals and sound. A GDD lists *rules and mechanics*, whose emergent interactions no human mind can accurately simulate. A greybox lets the computer run the rules while the human mind supplies missing art—making it the true equivalent of reading a screenplay.

### 2.7 Four Core Mental Models Supporting Iteration
1. **The Paradox of Quality**: **Tolerating low intermediate quality produces the highest final quality**—because a game's ultimate ceiling is set by its **number of valid iterations**, and chasing early polish starves iteration count.
2. **The Fallacy of Vision**: Confusing a glowing mental movie of an *experience* (Daniel Gilbert's **prefeeling**, which stitches together highlight moments while filtering out boredom and friction) with a *mechanic system* capable of generating it. **Antidote: force yourself to vividly picture the worst possible experience** (getting hopelessly stuck, tedious backtracking, baffling UI).
3. **Serendipity & Unknown Unknowns**: Game history's greatest breakthroughs and deadliest bugs are almost always unanticipated (*Rogue*'s emergent stories, *BioShock*'s Big Daddy & Little Sister loop, *Portal*'s placeholder TTS voice accidentally birthing GLaDOS, *Braid*'s final twist, *Tetris*, *SimCity*). **Capturing serendipity is not luck—it is observational discipline: actively hunt for anomalies and force beliefs to yield to observation rather than twisting observation to defend beliefs.**
4. **Trusting Iteration**: Intellectual agreement ≠ emotional faith; building muscle-memory trust in iteration usually requires living through real projects tested hard against live players.

---

## 3. Creating Knowledge & the Organic Process

> **Core Thesis**: A game is not an assembly of physical artifacts—it is a **knowledge system** (not wooden chess pieces, but the rules of chess themselves). The real bottleneck of game development is not "production labor," but **inventing, refining, validating, and integrating design knowledge**.

### 3.1 The 9 Knowledge Cards (Methods of Creating Knowledge)

| # | Method | Use Case & Mechanism | Enabling Conditions | Common Traps |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Contemplation** | Long-horizon (hours to years) conscious thought paired with subconscious background incubation (shower, walk, waking insights); like Edison, Darwin, and da Vinci, **incubate multiple problems in parallel** and carry a notebook everywhere. | Two hard prerequisites: **(1) Broad cross-disciplinary knowledge** to fuel analogical leaps; **(2) A relaxed state** (brain imaging shows the right **anterior superior temporal gyrus (aSTG)** activating right before insight, while **fear, anger, and tense hyper-focus cut off its flow**). | Unpredictable; easily crushed by crunch pressure and workplace anxiety. |
| 2 | **Research** | **Directed research** (studying architecture, history, competitor mechanics) + **Semi-random research** (curiosity-driven reading outside games that supplies unexpected future ingredients, e.g., Art Deco + Objectivism → *BioShock*). | Encourage teammates to pursue widely diverse interests outside the industry. | **Cultural Echo Chamber**: the whole team watches the same sci-fi films and plays the same hit games, breeding derivative ideas. |
| 3 | **Art Methods** | Thinking through making—bypassing verbal bottlenecks and letting medium accidents trigger breakthroughs (concept art, storyboards, Pixar color scripts, sculpting, Orson Scott Card–style map drawing to build worlds, short stories, improv acting). | Allow accidental discoveries in sketches to rewrite original assumptions. | Mistaking exploratory sketches for locked production blueprints. |
| 4 | **Brainstorming** | Rapidly accumulating raw candidate ideas during divergent exploration. | Widening the early option pool. | **Uneven quality and weak at rigorous refinement**; must pair with filtering and validation. |
| 5 | **Written Analysis** | Rigorous prose, diagrams, mathematical derivations, and logical proofs achieving depth impossible in spoken conversation. | Tackling highly complex systems, balance math, or economic models. | Hardens into overplanning if treated as binding promises rather than testable hypotheses. |
| 6 | **Debate** | Adversarial questioning built to **rapidly expose hidden assumptions and logical holes**. | Requires **all 4 conditions simultaneously**: **(1) Skilled debaters** (strike core flaws instead of nitpicking); **(2) Cognitive diversity** (avoid hiring clones of yourself); **(3) Mutual respect** (attack ideas, never people); **(4) Fearlessness / equal footing** (if superiors punish dissent, debate dies instantly). | Actively harmful inside power-asymmetric, ego-driven, or homogeneous teams. |
| 7 | **Testing** | Strictly distinguish four empirical tools: **Playtesting** (experience), **Usability Testing** (interface/controls), **QA** (defects), and **Focus Testing** (market interviews; requires no playable build). | Match the exact testing modality to the question being asked. | **Never confuse focus testing with playtesting**—discussing a concept ≠ playing a system. |
| 8 | **Metrics / Telemetry** | Automated instrumentation logging behavioral curves and heatmaps across hundreds to millions of players, revealing subtle imbalances invisible to small samples (e.g., a 55% win-rate edge) and rare exploits. | ***Half-Life*** (Ken Birdwell logged position, health, death, and save curves to spot dead zones and difficulty spikes); ***Halo: Reach*** (one-button "Report Lag" tagging full network replay logs). | Shows *where* anomalies happen, rarely *why* they feel wrong emotionally. |
| 9 | **Invented Methods** | Returning to first principles to invent custom epistemic tools for novel problems (niche-audience test protocols, bespoke economy simulators, remote debate formats). | Treat "designing knowledge tools" as a core designer competency. | Mechanically forcing off-the-shelf templates onto unfamiliar problems. |

### 3.2 The Organic Process
- **How the Wright Brothers (<\$1,000) Beat Samuel Langley (\$70,000 U.S. Government Grant)**: Langley poured funding into already-understood territory (building bigger engines). The Wright brothers diagnosed the true knowledge bottleneck—**aerodynamic control**—and built cheap custom knowledge tools (a precision wind tunnel testing 200 airfoil profiles; a bicycle-mounted wing test rig to measure lift without crashing), logged **1,000+ glider flights in 1902**, and wove together math, experimentation, debate, and subconscious contemplation (twisting a cardboard box inspired wing-warping), progressing cleanly from kite → uncrewed glider → controlled glider → short powered flight.
- **True Topology (7-Node Organic Network)**: The simple 3-step loop is only a teaching abstraction. Real development is a dense bidirectional web: `Research ↔ Thinking ↔ Calculating ↔ Testing Models ↔ Discussion ↔ Creating → Testing → [Feedback to all nodes]`. Every micro-undo, quick self-test, and tweak creates knowledge; **leaders can steer macro direction, but must never attempt to linearly choreograph every micro-step.**

---

## 4. Dependencies & Build Order

> **The Wildlife Sanctuary Parable**: Rangers feed elk → elk boom and strip aspen and willow groves bare → beavers vanish → ponds dry up and fish die out → grizzly bears starve → wolves surge → deer populations collapse. Small changes in complex systems send cascading shockwaves along hidden dependency chains.

### 4.1 The Dependency Stack
- **Definition of Dependency**: Element B depends on foundational element A whenever a design change in A **forces** a corresponding change in B (e.g., raising character run speed from 5 km/h to 7 km/h invalidates completed run-cycle animations).
- **Mapping Method**: Break the game into discrete subsystems, mechanics, and interfaces; **deliberately prune the weakest edges and minor circular loops** (keep the map actionable for decisions instead of falling into endless academic analysis); stack strongly dependent elements atop the foundations they rely on.
- **Key Caveat**: A Dependency Stack depends on *concrete design specifics*, never abstract labels.
- **Case Study: *Fantasy Castle* (22 Subsystems)**:
  - `L1 Foundation`: Characters
  - `L2`: Construction, Friendships, Families, Races
  - `L3`: Education, Religion, Farming, Walls (depend on Construction); Romance (depends on Friendships + Families)
  - `L4`: Inventions (Education), Wrath of the Gods (Religion), Trade & Seasons (Farming), Combat (Walls + Characters), Crossbreeding (Races + Romance), Soap Opera (Romance)
  - `L5`: Adventurers (Trade), Raiding Parties & Goblin Attacks (Combat)
  - `L6 Top Layer`: Traps & Fortifications (depend on Goblin Attacks)

### 4.2 Cascading Uncertainty
Dependency chains **exponentially amplify** the rework risk of upper-layer designs:

$$P_{\text{top layer unchanged}} = p^n$$

- **Conservative / Derivative Design** (per-layer certainty $p = 80\%$, depth $n = 5$, e.g., `Characters → Construction → Walls → Combat → Goblin Attacks`): $0.8^5 \approx \mathbf{33\%}$.
- **High-Risk Original Design** (per-layer certainty $p = 30\%$, depth $n = 5$): $0.3^5 \approx \mathbf{0.2\%}$ (**99.8% guaranteed to be scrapped and rebuilt**).
- **Golden Build Rule**: **Iterate strictly bottom-up.** Use greyboxing and playtesting to raise foundational certainty from 40% on paper to ≥90% in reality before building the next layer on top.

### 4.3 The Design Backlog
- An **unordered, loose, decoupled idea pool** (inspired by Scrum's product backlog) for parking upper-layer concepts instead of prematurely fusing them into rigid, interlocking documentation.
- **Execution Flow**: Extract only the minimal foundational slice first (e.g., in *Fantasy Castle*, build only `Characters → Construction → Farming`) and place the other 19 systems into the Backlog. Once the base is solid, pull **1** high-value item at a time onto the stack and iterate. **Health Signal: most Backlog entries never get built—meaning the core is already strong enough to carry the whole game.**

### 4.4 Core Gameplay Subtractive Test
- **Extraction Algorithm**: Continuously strip away every removable feature, UI piece, and content item until the game just loses meaningful play, then **restore the last element removed** (modern games can typically shed **95%+** of their scope).
- **Classic Core Gameplay Reference Table**:
  - ***Civilization V***: Map, cities, settlers, warriors
  - ***Unreal Tournament***: Map, first-person controls, gun
  - ***StarCraft II***: Map, Command Center, worker, Marine
  - **Tower Defense**: Map, protected objective, towers, advancing enemies
  - **Dungeon Crawler**: Character, dungeon, hero, monsters, leveling up
  - **Fighting Games**: Movement, attacks, blocking, throws
- **Exceptions & Multi-Core Hybrids**: Purely content-driven point-and-click adventures lack an isolated mechanical core; hybrids like ***Fallout 3*** contain **3 independently viable gameplay cores** (FPS combat core / narrative RPG core / open-world exploration & sightseeing core), allowing the team to prove one core first and expand outward.

### 4.5 Micro-Scale Dependency Stacks & Negotiating External Demands
- **Daily Micro-Scale Application (Single Character / Single Feature)**: Example — speedster team-brawler character **"Cap"**:
  - Stack A: `Speed (high tech/pathfinding risk) → Wall Bounce (high risk) → Flip Kick (low intrinsic risk, high cascading risk)`
  - Stack B: `Roundhouse Kick (low tuning risk) → Knockdown (high frustration risk, cut candidate) → Leg Sweep (high cascading risk)`
  - **Execution Strategy**: Build and thoroughly iterate the `Speed + Roundhouse Kick` core first; park the remaining 4 moves in the character Backlog.
- **Handling External / Marketing Upfront Demands**: Marketing and publishers routinely push to lock down promotional selling points early. **Non-Negotiable Rule: never pre-commit to or publicly announce features sitting high on the Dependency Stack**—the modest upside of early publicity is dwarfed by the catastrophic cost of defending broken upper-layer promises after the foundation shifts.
