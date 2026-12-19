<script setup lang="ts">
const id = String(useRoute().params.id)
const { club, name } = useTeam(id)
</script>

<template>
  <FestspielenView :club="club" :highlight="name" />
</template>
