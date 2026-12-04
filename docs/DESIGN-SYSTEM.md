# Design System Direction

## Status

Instrument Serif carries the cover and chapter titles. Bricolage Grotesque is used for the wordmark and large totals, DM Sans for controls and body copy, and IBM Plex Mono for labels and dates. Fonts are hosted with the application. The circular Replay mark combines a play triangle with an open loop and a commit point. It appears in the header, browser icon, and downloadable recap. The homepage pairs a charcoal background with GitHub’s dark green contribution scale. The desktop form sits to the left of a January–December calendar. On phones the form comes first. The date cells form the digits 2026 in green. The year sits beneath the chart, with the selected date alongside it. Visitors can inspect dates by touch, pointer, or arrow key. The palette and typography live in `src/app/editorial.css`.

The lookup input uses a spinner during requests, a GitHub avatar and check when resolved, and an inline list for ambiguous email results. Year and month use one disclosure pattern with a visible current choice, arrow-key navigation, and Escape to close. Chapters use names and a progress rail. ScrollTrigger reveals posters and charts as they enter the snap-scrolling deck. The opener pairs an active-day headline with a date card that switches between first and peak activity.

## Creative idea: activity leaves a signal

GitReplay visualizes a year of development as a recorded signal: commits become pulses, active days form fields, repositories become orbiting bodies or stacked editions, and patterns resolve from apparent noise. The identity should feel computational and editorial—precise enough for data, expressive enough for a personal story.

This is not a terminal-themed dashboard and not a Spotify imitation. Familiar developer material may appear through structure—grids, diffs, timestamps, branches—not through clichéd neon code rain or decorative command prompts.

## Visual principles

1. **Poster, not panel.** Each story scene has one dominant idea, one hierarchy, and a composed edge-to-edge field.
2. **Data makes the ornament.** Marks and geometry encode real values or meaningful story state whenever possible.
3. **Controlled collision.** Large type may crop, rotate, or overlap geometry while essential values remain readable.
4. **Flat color with intent.** Prefer decisive color fields and sharp contrast. Gradients are rare and functional.
5. **A coherent season, varied scenes.** Slides change composition and palette while recurring type, grid, and signal motifs make them recognizably GitReplay.
6. **Motion reveals structure.** Animation explains order, accumulation, comparison, or transformation.

## Token architecture

Use semantic CSS custom properties exposed through Tailwind. Components consume semantic roles, not raw palette names.

```text
color
  canvas: base, inverse, accent-field
  ink: primary, secondary, inverse, muted
  accent: primary, secondary, signal, warning
  data: low through high, category series
  border: subtle, strong, focus

type
  family: display, body, mono
  scale: micro, label, body, lead, title, hero, colossal
  weight: regular, medium, strong, black
  tracking: tight, normal, wide

space
  page gutter, section gap, cluster gap, inline gap

motion
  duration: instant, fast, base, slow, scene
  easing: enter, exit, move, spring

layer
  base, art, content, controls, overlay, toast
```

Token values must pass contrast checks in the combinations in which they are actually used. Data colors need a non-color cue for essential distinctions.

## Typography

- Use an expressive display family with shapes strong enough for oversized editorial composition.
- Use a highly legible text family for instructions, caveats, and controls.
- Use monospace sparingly for dates, small data labels, and technical provenance—not as the whole brand.
- Load fonts deliberately, subset where licensing permits, and provide metric-compatible fallbacks to limit layout shift.
- Use fluid sizes with tested minimums and maximums. Cropped display type is decorative only when the accessible text remains complete.
- Use sentence case for interface copy. Uppercase is reserved for short labels.

The font packages include their OFL licenses. Bricolage Grotesque and DM Sans use variable weights. PNG export loads the local display face and falls back to a system font if needed.

## Color

The eventual palette should include:

- a quiet light and a deep dark canvas;
- a high-energy signature pair that is not associated with Spotify green;
- two or more supporting scene fields;
- a sequential contribution scale with accessible endpoints;
- functional success, warning, error, focus, and muted roles.

Do not rely on a single global dark theme. Scene palettes may invert, but persistent controls must remain recognizable and accessible. Avoid rainbow gradients as a shortcut for energy.

## Layout and shape

- Base compositions on a responsive editorial grid, with deliberate breaks for display elements.
- Use square or sharp-edged geometry by default. Radius should communicate an interactive control, chip, or specific motif rather than soften every container.
- Keep persistent story controls in a stable safe area across scenes.
- Respect notches and browser safe-area insets on mobile.
- Avoid nesting content in generic centered cards when the full viewport can carry the composition.

## Data visualization

- Contribution grids must preserve chronological order and expose accessible summaries.
- Visual area, length, and position should correspond consistently to values when a graphic implies comparison.
- Decorative transformations may follow a reveal, but the user must be able to recover the underlying value.
- Estimated data includes a visible estimate marker and coverage explanation.
- Provide text equivalents for graphics and never rely on hover alone.
- Design zero, unavailable, and partial states as first-class compositions.

## Motion grammar

| Pattern | Purpose | Preferred behavior |
| --- | --- | --- |
| Accumulate | Show contributions building over time | Ordered cells/marks resolve into the final value |
| Transform | Connect one metric to the next | Shared geometry changes role across a scene boundary |
| Emphasize | Direct attention to a key value | Brief scale/position/type-axis change with restrained overshoot |
| Navigate | Communicate story direction | Consistent scene transition tied to forward/back action |
| Respond | Confirm direct manipulation | Immediate, small feedback on press, drag, or focus |

GSAP owns authored chapter entrances and scroll effects. Scroll-driven color transitions follow the gesture in either direction. Native controls carry focus and selection, even when motion is reduced.

Auto-advance, if introduced, must be pausable and must not outrun screen-reader or reading needs. Essential controls cannot wait for an animation to finish.

## Reduced motion

Reduced motion is an alternate art direction:

- replace large travel, rotation, zoom, parallax, and rapid accumulation with cuts or short opacity changes;
- render data near its resolved state;
- preserve progress, hierarchy, focus movement, and narrative order;
- disable nonessential looping motion;
- keep direct interaction feedback visible without vestibular effects.

Implementation should respond to the OS preference and allow a future in-product override.

## Interaction and accessibility

- Use native controls and visible focus styles.
- Target at least 44 by 44 CSS pixels for primary touch controls where layout allows.
- Do not attach essential meaning only to pointer position, hover, sound, color, or animation.
- Story navigation exposes current position and button purpose to assistive technology.
- Lookup errors are associated with their field and announced without moving focus unpredictably.
- Text and essential controls maintain WCAG 2.2 AA contrast.

## Content patterns

- Lead with the number or pattern, then a concise interpretation.
- Name scope honestly: “public contributions,” not “everything you built.”
- Use “estimated” beside estimated language and other proxy metrics.
- Use “We couldn't retrieve this” for failure and “No recorded activity” only for a successful zero.
- Personality copy explains observable inputs and avoids claims about identity beyond GitHub activity.

## Phase 2 exploration checklist

- Select and license the type system.
- Produce at least three distinct creative territories before converging.
- Test signature colors for contrast, color-vision deficiencies, screenshots, and share rendering.
- Define responsive grid, type, spacing, radius, border, and shadow tokens.
- Prototype one landing transition and one data accumulation in standard and reduced motion.
- Test 320 px mobile, common mobile, tablet, laptop, and wide desktop compositions.
- Establish performance budgets for fonts, initial JavaScript, animation work, and image assets.
- Document final tokens and reusable patterns here before broad component implementation.

Account and project code-change reports use the same four figures. Each value carries a text label. Incomplete line counts use a ≥ sign and an explanation alongside the numbers. Code change and contribution totals follow the repository title. The feature section follows the totals. Feature cards cycle through yellow, deep green, and red. Dark outlines, offset shadows, and alternating desktop angles frame the Instrument Serif headings. The grid shows two columns on desktop and one on narrow screens. Cards expand to fit the complete description. The personality scene pairs a badge with the annual activity that earned it. Its final composition is visible with reduced motion.

The wrap loader names each request and shows its actual status. A calendar-inspired pixel board cycles through four designs with a keyboard- and touch-friendly button. Reduced motion shows each design immediately. Back to search is available throughout loading. Open wrap now appears as soon as the calendar returns. The soundtrack starts muted and the wrap header controls playback.
