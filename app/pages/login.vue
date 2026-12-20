<script setup lang="ts">
// Anmeldung ohne Passwort: Link per E-Mail ODER 6-stelliger Code (praktisch, wenn die App als Home-Bildschirm-App läuft)
definePageMeta({ layout: false })
const supabase = useSupabaseClient()
const user = useSupabaseUser()
const toast = useToast()
const email = ref('')
const code = ref<string[]>([])
const step = ref<'email' | 'code'>('email')
const loading = ref(false)

// nach dem Login zur ursprünglich aufgerufenen Seite (z. B. Einladungslink), sonst Start
const target = useSupabaseCookieRedirect().pluck() || '/'
watchEffect(() => {
  if (user.value) navigateTo(target)
})

async function sendLink() {
  loading.value = true
  const { error } = await supabase.auth.signInWithOtp({
    email: email.value.trim(),
    options: { emailRedirectTo: `${window.location.origin}/confirm` },
  })
  loading.value = false
  if (error) return toast.add({ title: 'Senden fehlgeschlagen', description: error.message, color: 'error' })
  step.value = 'code'
}

async function verify() {
  loading.value = true
  const { error } = await supabase.auth.verifyOtp({ email: email.value.trim(), token: code.value.join(''), type: 'email' })
  loading.value = false
  if (error) return toast.add({ title: 'Code ungültig', description: error.message, color: 'error' })
  navigateTo(target)
}
</script>

<template>
  <div class="safe-top flex min-h-dvh flex-col items-center justify-center bg-(--color-court) p-6 text-white">
    <AppLogo :size="72" />
    <h1 class="mt-4 text-3xl font-extrabold tracking-tight">Trainer<span class="text-bank-500">bank</span></h1>
    <p class="mt-1 text-center text-sm text-white/70">Gegneranalyse, Spielauswertung und Festspielen – für Handball-Trainer.</p>

    <div class="mt-8 w-full max-w-sm rounded-2xl bg-(--ui-bg) p-5 text-(--ui-text)">
      <form v-if="step === 'email'" class="space-y-4" @submit.prevent="sendLink">
        <UFormField label="E-Mail-Adresse">
          <UInput v-model="email" type="email" autocomplete="email" required placeholder="trainer@verein.de" size="lg" class="w-full" />
        </UFormField>
        <UButton type="submit" block size="lg" :loading="loading" icon="i-lucide-mail">Anmelde-Link schicken</UButton>
        <p class="text-xs text-(--ui-text-muted)">Kein Passwort nötig. Neu hier? Mit der ersten Anmeldung wird dein Account angelegt.</p>
      </form>
      <form v-else class="space-y-4" @submit.prevent="verify">
        <p class="text-sm">Wir haben dir eine E-Mail an <b>{{ email }}</b> geschickt. Tippe auf den Link – oder gib den Code aus der E-Mail ein:</p>
        <UPinInput v-model="code" :length="6" otp size="lg" class="justify-center" @complete="verify" />
        <UButton type="submit" block size="lg" :loading="loading">Anmelden</UButton>
        <UButton variant="link" color="neutral" block @click="step = 'email'">Andere E-Mail-Adresse</UButton>
      </form>
    </div>
  </div>
</template>
