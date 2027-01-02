<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Test combat state transitions with a lightweight Phaser mock, and verify rendering in the browser; this isolates attack regressions without requiring a GPU in unit tests.
- Keep bishop blessings on the scene simulation clock with a shared summon cooldown; this prevents overlapping bishops from stacking heals and keeps pause behavior consistent.
- Track angel shields as temporary damage absorption on fighters and split falling fire only on ground impact; this keeps protection and projectile lifecycles independent of visual effects.
- Render siege structures from platform dimensions without changing collision surfaces; this preserves existing jump routes while replacing placeholder supports.
- Keep each journey's unlocks, play time and merchant progression in its selected save slot; pass a slot snapshot into Phaser and write updates back through the save-slot module so parallel journeys never share upgrades.
- Keep cutscene progression in a browser-safe pure module and render illustrated dialogue in React outside Phaser; this allows deterministic transition tests without touching combat. Store intro completion per slot, treating pre-cinematic saves as already introduced, to preserve existing journeys.
- Keep prologue score selection and voice timbres in a pure module and use the shared Sound scheduler with stoppable music sources; this prevents combat music overlapping cutscenes or lingering after a scene change.

- Keep world discovery, reveal acknowledgments, boss defeats and region checkpoints in each existing journey slot; use a pure world module for crossing rules so map animations cannot unlock unexplored territory.
