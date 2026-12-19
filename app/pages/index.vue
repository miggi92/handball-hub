<script setup lang="ts">
const repo = useTrainerRepo()
const { data: teams, status } = await useAsyncData('my-teams', () => repo.listTeams(), { default: () => [] })
const demo = useRuntimeConfig().public.demo
</script>

<template>
  <div>
    <AppHeader title="Meine Mannschaften">
      <template #actions>
        <UButton to="/einstellungen" icon="i-lucide-settings" color="neutral" variant="ghost" class="text-white hover:bg-white/10" aria-label="Einstellungen" />
      </template>
    </AppHeader>
    <main class="safe-bottom mx-auto max-w-2xl space-y-3 p-3">
      <UAlert v-if="demo" color="info" variant="subtle" icon="i-lucide-flask-conical" title="Demo-Modus" description="Ohne Account: Deine Daten bleiben nur in diesem Browser." />
      <InstallCard compact />
      <template v-if="status === 'pending'">
        <USkeleton v-for="i in 2" :key="i" class="h-32 w-full rounded-2xl" />
      </template>
      <TeamCard v-for="t in teams" :key="t.id" :team="t" />
      <div v-if="status !== 'pending' && !teams.length" class="rounded-2xl bg-(--ui-bg) p-6 text-center ring ring-(--ui-border)">
        <AppLogo :size="56" />
        <h2 class="mt-3 text-lg font-semibold">Willkommen auf der Trainerbank</h2>
        <p class="mt-1 text-sm text-(--ui-text-muted)">Lege die Mannschaft(en) an, die du trainierst. Spielplan, Tabelle, Gegner und Spielberichte kommen automatisch von handball4all.</p>
      </div>
      <UButton to="/teams/new" block size="xl" icon="i-lucide-plus">Mannschaft hinzufügen</UButton>
    </main>
  </div>
</template>
