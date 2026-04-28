<script setup>
import Navbar from './components/layout/Navbar.vue'
import Bottombar from './components/layout/Bottombar.vue'
</script>

<template>
  <div class="min-h-screen bg-[hsl(0,0%,8%)] text-white pb-16">
    <Navbar />
    <RouterView />
    <Bottombar />
  </div>
</template>
