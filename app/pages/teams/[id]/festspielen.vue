<script setup lang="ts">
import { LeagueClass } from '#shared'

const id = String(useRoute().params.id)
const { club, name, record } = useTeam(id)
// Männer oder Frauen: ergibt sich aus der Liga der Mannschaft (M-BOL / F-BOL / mA / wB …)
const gender = computed(() => (record.value ? LeagueClass.gender(record.value.leagueShort, record.value.leagueName) : null))
const highlight = computed(() => (record.value && LeagueClass.isSenior(record.value.leagueShort) ? name.value : undefined))
</script>

<template>
  <FestspielenView v-if="gender" :key="gender" :club="club" :og="record!.og" :gender="gender" :highlight="highlight" />
  <UAlert
    v-else-if="record"
    color="warning"
    icon="i-lucide-info"
    title="Kein Festspiel-Status für diese Liga"
    :description="`Aus „${record.leagueShort || record.leagueName}“ geht nicht hervor, ob Männer oder Frauen spielen.`"
  />
</template>
