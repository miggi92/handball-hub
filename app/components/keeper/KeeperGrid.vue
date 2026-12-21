<script setup lang="ts">
// Tor in 3×3 Ecken: Paradenquote je Ecke (grün = viel gehalten, rot = viel drin). Sicht der Werfer:in.
import { GOAL_CORNERS, type KeeperLine } from '#shared'

const props = defineProps<{ line: KeeperLine }>()
const cells = computed(() =>
  GOAL_CORNERS.map((c) => {
    const t = props.line.corners[c]
    return { c, t, weak: c === props.line.weakCorner, strong: c === props.line.strongCorner }
  }),
)
/** Farbe nach Quote: 0 % rot … 100 % grün, ohne Würfe neutral */
const bg = (q: number | null | undefined) => (q == null ? 'transparent' : `color-mix(in oklab, var(--color-red-500) ${100 - q}%, var(--color-green-500))`)
</script>

<template>
  <div>
    <div class="mx-auto grid max-w-72 grid-cols-3 gap-0.5 rounded-t-md border-4 border-b-0 border-(--ui-text-muted) bg-(--ui-border) p-0.5">
      <div
        v-for="x in cells"
        :key="x.c"
        class="flex aspect-[3/2] flex-col items-center justify-center rounded-sm text-center text-white"
        :class="!x.t && 'bg-(--ui-bg) text-(--ui-text-dimmed)!'"
        :style="x.t ? { background: bg(x.t.quote), opacity: x.t.faced < 3 ? 0.55 : 1 } : {}"
        :title="x.c.replace('-', ' ')"
      >
        <template v-if="x.t">
          <span class="tabular text-sm font-bold leading-none">{{ x.t.quote }} %</span>
          <span class="tabular text-[10px] leading-tight opacity-90">{{ x.t.saves }}/{{ x.t.faced }}</span>
        </template>
        <span v-else class="text-xs">–</span>
      </div>
    </div>
    <p class="mt-1 text-center text-[11px] text-(--ui-text-muted)">Paraden je Ecke, aus Sicht der Werfer:in · blass = unter 3 Würfe</p>
  </div>
</template>
