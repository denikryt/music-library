<script setup>
import Navbar from './components/layout/Navbar.vue'
</script>

<template>
  <div class="min-h-screen bg-[hsl(0,0%,8%)] text-white">
    <Navbar />
    <RouterView />
  </div>
</template>
