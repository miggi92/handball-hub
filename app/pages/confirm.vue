<script setup lang="ts">
// Rücksprung aus dem Anmelde-Link
definePageMeta({ layout: false })
const user = useSupabaseUser()
const target = useSupabaseCookieRedirect().pluck() || '/'
watch(user, (u) => u && navigateTo(target), { immediate: true })
</script>

<template>
  <div class="flex min-h-dvh items-center justify-center bg-(--color-court) text-white">
    <div class="text-center">
      <AppLogo :size="56" />
      <p class="mt-4">Anmeldung läuft …</p>
    </div>
  </div>
</template>
