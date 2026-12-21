<script setup lang="ts">
// Torhüter:innen-Tabelle mit Paradenquote, 7m und auffälligen Ecken/Zonen; antippen = Ecken-Raster dieser Person.
import { SHOT_ZONES, type KeeperLine, type ShotZone } from '#shared'

type Line = KeeperLine & { name: string | null }
const props = defineProps<{ keepers: Line[]; total: KeeperLine }>()
const selected = ref<string | null>(null)
watch(() => props.keepers, (k) => {
  if (selected.value != null && !k.some((x) => x.nr === selected.value)) selected.value = null
})
const shown = computed(() => props.keepers.find((k) => k.nr === selected.value) ?? props.total)
const corner = (c: string | null) => (c ? c.replace('-', ' ') : '–')
const zone = (z: ShotZone | null) => (z ? SHOT_ZONES[z] : '–')
const quote = (q: number | null) => (q == null ? '–' : `${q} %`)
</script>

<template>
  <div class="space-y-3">
    <div class="-mx-1 overflow-x-auto">
      <table class="tabular w-full text-sm whitespace-nowrap">
        <thead class="text-left text-xs text-(--ui-text-muted)">
          <tr>
            <th class="px-1 py-1 font-medium">TW</th>
            <th class="px-1 py-1 text-right font-medium">aufs Tor</th>
            <th class="px-1 py-1 text-right font-medium">Paraden</th>
            <th class="px-1 py-1 text-right font-medium">Quote</th>
            <th class="px-1 py-1 text-right font-medium">7m</th>
            <th class="px-1 py-1 font-medium">schwach</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-(--ui-border)">
          <tr
            v-for="k in keepers"
            :key="k.nr"
            class="cursor-pointer"
            :class="selected === k.nr && 'bg-(--ui-bg-elevated)'"
            @click="selected = selected === k.nr ? null : k.nr"
          >
            <td class="max-w-36 truncate px-1 py-1.5">{{ k.nr ? `#${k.nr}` : 'ohne Angabe' }} <span v-if="k.name" class="text-(--ui-text-muted)">{{ k.name }}</span></td>
            <td class="px-1 py-1.5 text-right">{{ k.faced }}</td>
            <td class="px-1 py-1.5 text-right">{{ k.saves }}</td>
            <td class="px-1 py-1.5 text-right font-semibold">{{ quote(k.quote) }}</td>
            <td class="px-1 py-1.5 text-right">{{ k.sevenM.faced ? `${k.sevenM.saves}/${k.sevenM.faced}` : '–' }}</td>
            <td class="px-1 py-1.5 text-xs">{{ corner(k.weakCorner) }}<template v-if="k.weakZone"> · {{ zone(k.weakZone) }}</template></td>
          </tr>
          <tr v-if="keepers.length > 1" class="cursor-pointer font-semibold" :class="selected === null && 'bg-(--ui-bg-elevated)'" @click="selected = null">
            <td class="px-1 py-1.5">Gesamt</td>
            <td class="px-1 py-1.5 text-right">{{ total.faced }}</td>
            <td class="px-1 py-1.5 text-right">{{ total.saves }}</td>
            <td class="px-1 py-1.5 text-right">{{ quote(total.quote) }}</td>
            <td class="px-1 py-1.5 text-right">{{ total.sevenM.faced ? `${total.sevenM.saves}/${total.sevenM.faced}` : '–' }}</td>
            <td class="px-1 py-1.5 text-xs">{{ corner(total.weakCorner) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="text-xs font-medium text-(--ui-text-muted)">{{ shown === total ? 'Alle Torhüter:innen' : `#${selected}` }}<template v-if="shown.strongCorner"> · stark: {{ corner(shown.strongCorner) }}</template></p>
    <KeeperGrid :line="shown" />
  </div>
</template>
