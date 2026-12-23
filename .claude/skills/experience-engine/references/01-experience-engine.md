# Core Paradigm: The Experience Engine

> Corresponds to *Designing Games* Part I Introduction & Chapter 1, "The Experience Engine."

---

## 1. Foundational Paradigm: Games as Artificial Systems That Manufacture Experience

### 1.1 The Inventor's Machine: Rules Give Objects a Soul
- **Core Axiom**: Game design lives neither in code, art, or audio, nor in wooden pieces or a board itself — it lives in the **carefully crafted Rule System**. Rules are what endow inert wooden pieces with tension, suspense, camaraderie, and growth.
- **Definition of a Game**: A game is **an artificial system engineered to produce experiences**. Abandon the "film/novel" analogy and treat games as an **Experience Engine**: whereas physical machines output thrust or heat, a game outputs **emotional and cognitive experiences inside the player's mind**.
- **Craft vs. Process**: Design craft does not dictate your creative goal (just as Newton's laws can build either a rowboat or a Saturn V rocket); it reveals **causal tradeoffs**. Design process compensates for the fact that humans can never predict every emergent consequence in advance.

### 1.2 The Indirect Causal Pipeline
Film, literature, and choreography directly author fixed **sequences of events**. Game designers do not author events directly; they craft **mechanics**, and player interaction with those mechanics dynamically generates unique events at runtime:

```text
[Mechanics Wrapped in Fiction]
        │  × Real-Time Player Interaction
        ▼
[Fictionalized Events]
        │  → Alter or Threaten Human Values
        ▼
[Subconscious Emotional Triggers]
        │  → Automatically Processed Inside the Emotional Black Box
        ▼
[Micro & Macro Emotions]
        │  → Interwoven with Thought, Insight, and Decisions Over Time
        ▼
[Experience]  ← Exists Solely Inside the Player's Mind
```

- **Example (*Super Mario Galaxy*)**: The game disc contains only mechanics (jump input, gravity, collision, lava igniting Mario's rear, mid-air steering). The dramatic event — *"botch a jump → rear catches fire and blasts skyward like a rocket → pull off a clutch mid-air recovery"* — exists solely in live runtime interaction.
- **The Double-Edged Nature of Indirection**: Indirection is both the source of a game's boundless replayability and player freedom, and the exact reason transplanting linear-media habits reliably fails.

### 1.3 Primacy of Emotion and Micro-Emotion Sensitivity
- **Events matter only when they evoke emotion**; any event that fails to trigger an emotional response is dead noise.
- **Micro-Emotions > Extreme Emotions**: The vast majority of a game's experience consists of fleeting, subtle **Micro-Emotions** (a faint clench of frustration, a held breath of hesitation, a flash of dominance when an opponent winces). Like a chef distinguishing subtle spices or a musician hearing chords, **sensing second-by-second Micro-Emotions is a trainable core design skill** (such as pinpointing the exact second a player begins to feel bored).
- **Beyond "Fun"**: Judging games solely as "fun vs. not fun" is like a chef judging dishes solely as "tasty vs. gross." Modern games engineer the full emotional spectrum: competitive dominance (*Street Fighter II*), desperate dread (*System Shock 2*), somber grief (*DEFCON*), awe, sorrow, and quiet reflection.

---

## 2. Human Values, the Emotional Black Box, and Emotional Misattribution

### 2.1 Human Values and the Laws of Change
**Human Values** are things that matter to humans and can shift across positive, neutral, and negative states. **Emotion fires only when a Human Value changes — or is about to change.**
- **Core Value Axes**: `Life / Death`, `Victory / Defeat`, `Friend / Stranger / Enemy`, `Wealth / Poverty`, `High Status / Low Status`, `Companionship / Loneliness`, `Love / Conflict / Hatred`, `Freedom / Captivity`, `Danger / Safety`, `Knowledge / Ignorance`, `Mastery / Ineptitude`, `Health / Sickness`, `Leader / Follower`. Values can be virtual (a *Minecraft* shelter shifting `Danger → Safety`) or real-world (gambling chips, *PainStation*'s physical electric shocks).
- **4 Value-Driven Laws**:
  1. **Weight & Frequency Law**: Emotional intensity depends on the **importance and rate of change** of the shifting value, not the physical scale of the event (losing a pawn on Move 2 barely registers, whereas losing the pawn shielding your king on Move 40 flips `Victory → Defeat`; scouting an enemy base inflicts zero casualties yet upends the entire match).
  2. **Escalating Stakes Pattern**: Progressive stakes turn mechanically identical actions into emotional climaxes — as in *Call of Duty 4: Modern Warfare*'s killstreaks (`3-kill radar → 7-kill airstrike → 11-kill gunship`). Mechanically, the 11th kill is identical to the 1st, yet the emotional tension is worlds apart.
  3. **Anticipation / Pending-Change Law**: The subconscious prices "imminently branching futures" in real time. Sitting on a 10-kill streak in a dead-even match drives peak suspense; if your team has already locked in an insurmountable lead (the `Victory / Defeat` value is already frozen), earning the exact same gunship triggers almost no tension.
  4. **Information Reveal Equals State Change**: Discovering an already-settled fact (flipping a playing card, realizing a killer hides behind a specific door in a horror corridor) triggers the exact same emotional charge as generating an event live (rolling dice, a killer randomly teleporting). **Design Lever**: When changing physical game state frequently is difficult, **staged hiding and revealing of information** sustains suspense just as powerfully.

### 2.2 The Emotional Black Box and Emotional Misattribution
- **Emotional Black Box**: Emotional triggers execute automatically inside the subconscious; people clearly feel the emotional output, yet **cannot introspect to inspect the true logic that fired it**.
- **Capilano Suspension Bridge Study (Arthur Aron, 1973)**: Men who walked across a swaying suspension bridge 230 feet above a canyon were **4× more likely** to call the female researcher afterward than men who crossed a low, sturdy bridge — their brains **misattributed** fear-induced adrenaline and a racing heartbeat to romantic attraction (**Emotional Misattribution**).
- **Post-Hoc Confabulation**: Confronted with black-box emotions, the conscious mind invents the most plausible-sounding explanation and believes it completely (in the "4 identical pairs of socks" study, 80% of shoppers selected the rightmost pair and articulately praised its superior texture; TV dramas' "Leonard Cohen heavy moments" misattribute soundtrack-induced pathos to brilliant screenwriting).
- **Golden Rule of Playtesting**: When a tester says *"I loved it because the pacing was fast"* or *"This level is boring because the mage is too weak,"* **split the statement cleanly in two**:
  - ✅ **Trust the raw feeling** ("loved it" or "boring" is usually genuine);
  - ⚠️ **Distrust the causal explanation** ("because the pacing was fast / because the mage is weak" is likely post-hoc confabulation driven by Emotional Misattribution).
  - **The Only Reliable Fix**: Isolate true causes through **controlled single-variable iterative playtesting** and **Statistical Metrics Analysis**.

---

## 3. The 12 Basic Emotional Triggers

| # | Trigger | Psychological Mechanism | Practical Design Applications | Common Traps / Anti-Patterns |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Learning** | Evolution-wired drive to acquire survival skills; the higher the linked Human Values and the deeper the hidden complexity, the longer the thrill lasts. | Build multi-layered, non-obvious systems (*Chess* / *Poker* vs. *Tic-Tac-Toe*); choreograph **Insight / "Aha!" chain reactions** — plant scattered breadcrumbs early, then snap the entire **Mental Model** together with one final clue (the G-Man in *Half-Life*; spotting an enemy worker in an RTS and deducing a hidden expansion). | Once rules are transparent at a glance or completely solved, learning pleasure drops instantly to zero. |
| 2 | **Character Arcs** | Mirror empathy + curiosity to witness human nature revealed under high-stakes pressure (choosing skim vs. whole milk is dull; choosing between your spouse and your own life is gripping). | Blend **authored arcs** with **emergent arcs** (deciding whether to rescue a downed teammate amid a horde in *Left 4 Dead*, catching infidelity in *The Sims*, a booze-deprived tantrum spiral in *Dwarf Fortress*). | Low-stakes, cost-free character choices reveal nothing about human nature. |
| 3 | **Challenge** | Testing skill produces razor-sharp focus, mastery satisfaction, and the "one more run" urge. | Core engine for action, strategy, and competitive games; deeply coupled with Flow and Skill Range. | **Dogma Trap**: Assuming every great game *must* center on challenge. Goal-light or low-skill games (*The Sims*, *Minecraft*, *Dear Esther*) still evoke intense emotion. |
| 4 | **Social** | Directly alters real-world social values (`Stranger → Friend`, status shifts, showing off, trust, betrayal); beating a live human with the exact same move feels vastly better than beating AI. | **Two distinct modes**: (a) **Low-friction social scaffolding** (playing Catch — deliberately minimal so it never steals cognitive bandwidth from conversation); (b) **Event-driven social drama** (clutch spectator pressure in *Counter-Strike*, replay sharing, gifting, co-op assist cursors). | Cramming heavy mechanical complexity into a party game meant for real-world conversation destroys the social bond. |
| 5 | **Wealth** | Hardwired reward response to accumulating resources — fires strongly even for **purely virtual** gold and gear. | High-frequency loot drops and progression feedback (*Diablo III* elevates "feeling richer" itself into a standalone emotional pillar). | Devolves into a hollow treadmill when unsupported by pacing and substantive experience. |
| 6 | **Music & SFX** | Stealth subconscious channel operating continuously without requiring conscious attention; audio amplifies or counterpoints on-screen events. | Run the **Mute Test** regularly to measure how much emotion audio carries; use dynamic ambient scoring to reinforce or contrast visuals. | Overusing cliché, on-the-nose sound cues degrades into cheap gimmickry. |
| 7 | **Spectacle** | Instant sensory awe (exploding tanker trucks, dodging rockets in slow motion, crashing star destroyers); high budget, low conceptual barrier. | **Use strictly as an amplifier**: multiply emotional climaxes the player has actually earned through gameplay. | **Big-Budget Crutch Trap**: Stacking unearned explosions for cheap thrills breeds rapid desensitization and drowns out deeper, subtler emotions. |
| 8 | **Beauty** | Aesthetic pleasure from composition, color harmony, animation rhythm, or even finely crafted chess pieces and cards. | Invest selectively whenever beauty directly serves target mood and visual readability. | **Reflexive Beauty Trap**: Blindly chasing prettiness undermines horror or bleak tones, balloons art budgets, and injects visual noise that impairs gameplay judgment. |
| 9 | **Environment** | Evolved habitat instincts (children naturally prefer open savannas with water and shelter) plus nostalgia for familiar upbringing landscapes; lighting and weather powerfully steer mood. | Shape dominant emotion through environmental contrast: *Heavy Rain*'s sunny opening → relentless gloom and rain after losing a child; *Half-Life*'s 15 hours of claustrophobic underground labs → sudden release into a sunlit desert; *Metro 2033*'s dim yet warm subway stations vs. Moscow's toxic frozen surface. | Treating environments as static wallpaper rather than an active emotional engine. |
| 10 | **New Technology** | Novelty thrill of witnessing a breakthrough in graphics, physics, or animation for the very first time. | **Use new tech solely to unlock designs previously impossible**: *DOOM* endures because technology enabled new mechanics (monsters cutting the lights, pickup ambushes, growls in the dark, networked FPS), not merely non-orthogonal walls. | **Tech-Demo Trap**: Novelty decays rapidly and often substitutes spectacle for craft (e.g., the 1990s CD-ROM interactive-movie craze). |
| 11 | **Primal Threats** | Evolved disgust and fear instincts (rot, maggots, venomous snakes, spiders, gore); extremely cheap to produce. | Deploy only as seasoning backed by deeper psychological or systemic stakes. | **Cheap Gore Desensitization**: Modern players are largely numb to raw gore or giant spiders — and often laugh at them. |
| 12 | **Sexual Cues** | Biological attention magnet; cheap and immediate. | Use only when strictly aligned with target audience and tone. | **Gratuitous Fanservice Trap**: Undermines narrative credibility, breaks tone, and alienates non-target audiences. |

---

## 4. The Fiction Layer vs. Mechanics

- **The Fembot Metaphor (*Austin Powers*)**: Even when our rational mind knows a figure is a metal skeleton wrapped in thin rubber, our brain automatically perceives a living person with anger, fear, and intent. Likewise, Mario is mathematically just a collision cylinder, yet wrapping him in a **Fiction Layer** activates a living **Mental Model** in the player's mind — unlocking empathy, hunger, sorrow, and love.
- **Refuting the Immersive Fallacy (Eric Zimmerman)**: The Fiction Layer does not exist to fool players into "forgetting they are playing a game" — it exists to **superimpose a second layer of emotional meaning onto running mechanics**.
- **Emotional Division of Labor**:
  - **Mechanics excel at**: tension, triumph, frustration, learning pleasure, puzzle pride, social rivalry, and raw physiological arousal.
  - **Fiction excels at**: character empathy, wonder, awe, horror, humor, narrative arcs, and world atmosphere.
- **Mechanics-vs.-Fiction Friction & "Start to Crate"**:
  - Games are filled with wooden crates not because designers lack imagination, but because mechanics demand readable, functional cover geometry. Likewise, "amnesiac protagonists" (convenient world-building exposition), "fearless enemies / one-man super-soldiers" (simplified AI and pacing), and "ubiquitous violence" are all driven by mechanical legibility.
  - **Cautionary Example (*Player League* — Failed Nightclub Dating RTS)**: Subtle shifts in social emotion cannot be expressed cleanly through visual rules (players could not even memorize arbitrary colored relationship lines) nor exhaustively authored as branching dialogue; by contrast, the violence mechanic *"A shoots and hits B"* carries a near-zero cognitive barrier.
- **Design Tradeoff Spectrum**: Pure mechanics-first (*Chess* / *Poker*) → pure fiction-first (realism handcuffs balance tuning) → **highest craft: co-designing mechanics and fiction from Day 1 so each amplifies the other**.

---

## 5. Emotion Blending, Pacing Curves, Flow, and Immersion

### 5.1 Four Emotion-Blending Patterns
1. **Pure Emotion**: Stack aligned triggers like booster rockets (arcade fighting games = urgent music + lethal stakes + stylized hit impacts + competitive rivalry).
2. **Juxtaposition**: Deliberately pair seemingly contradictory emotions to forge complex, unforgettable experiences (*Gears of War*'s chainsaw-wielding machismo paired with an elegy for a ruined civilization). *Practical test*: swap a game's soundtrack for a sharply contrasting piece (e.g., pair a fighting game with Mozart's *Requiem*) to feel juxtaposition's power firsthand.
3. **Opposing Emotions**: Emotions that cancel out or sabotage each other. Examples: cutthroat competitive focus vs. relaxed party laughter (friends will deliberately "play casually" to protect the social vibe); or a tragic character dying only for the player to loot ammo and hear the protagonist cheer *"Awesome!"*, instantly shattering the mood.
4. **Atmosphere**: A pervasive background mood hanging over the entire experience like fog. **Diagnostic — The One-Minute Static Test**: Leave the avatar standing still for one full minute doing nothing; whatever you feel in that minute is the game's Atmosphere. The same serene, slow-moving atmosphere paired with different fiction yields either dreamy calm (*Flower*) or chilling nuclear dread (*DEFCON*).

### 5.2 Pacing Curves and 2D Emotion Space (Intensity × Valence)
- **Law of Emotional Adaptation**: Any emotion held constant goes numb; experience must rise and fall dynamically.
- **Classic Three-Act Pacing Curve**: Low start → early hook → steady climb and sustain → final push to peak climax → cool-down resolution. This curve can be authored through narrative or **emerge naturally from mechanics** (e.g., FPS Capture the Flag: squad rallying → midfield skirmishes → back-and-forth tug-of-war → frantic countdown escalation → last-second flag capture climax → scoreboard cool-down).
- **2D Emotion Space (Intensity × Valence)**: Do not bounce back and forth along a single `High ↔ Low` intensity axis; deliberately traverse **all four quadrants** — `High-Intensity Negative (anger / grief)`, `High-Intensity Positive (joy / euphoria)`, `Low-Intensity Negative (melancholy / sorrow)`, and `Low-Intensity Positive (contentment / calm)` — for deep freshness and lasting resonance.

### 5.3 Flow and Immersion
- **The Flow Channel (Mihály Csíkszentmihályi)**: `Challenge >> Skill → Anxiety / Confusion`; `Challenge << Skill → Boredom`; `Challenge ≈ Skill → Flow` (sustained by continuous micro-successes). Flow applies across all intensities and valences and serves as the **non-negotiable foundation** for almost every higher-order gaming experience.
- **Immersion & the Two-Factor Theory of Emotion (Schachter-Singer)**:
  - Immersion ≠ photorealistic graphics or a first-person camera; true immersion is **psychological mirroring (what the player thinks and feels right now matches what the character thinks and feels right now)**.
  - **Two-Factor Theory of Emotion**: `Emotion = Generic Physiological Arousal (racing heart, sweaty palms) + Cognitive Label (the brain's interpretation of why it is aroused)`. Epinephrine experiments prove physiological arousal carries **no intrinsic emotional direction** and is freely reshaped by contextual labels.
  - **Three-Step Immersion Engineering Formula**:
    1. **Establish Flow**: Strip away real-world distractions and self-consciousness;
    2. **Trigger Raw Physiological Arousal via Mechanics**: Ignite adrenaline through fast pacing, lethal risk, and high-pressure decisions;
    3. **Relabel Through the Fiction Layer**: The fictional context labels that arousal as the character's lived emotion (e.g., in *DOOM*, fast action mechanics pump the player full of adrenaline, the Martian-demon Fiction Layer relabels that arousal as **terror**, and the player's mind fuses both — instantaneously becoming the space marine).
