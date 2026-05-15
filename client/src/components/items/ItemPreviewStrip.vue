<script setup>
import { computed } from 'vue'
import { buildItemPreviewModel } from '../../utils/itemPreview.js'

const props = defineProps({
  item: Object,
})

/**
 * Reuse the same preview model across read-only and admin views so both
 * screens keep the same hero structure and the same media placement contract.
 */
const preview = computed(() => buildItemPreviewModel(props.item))
</script>

<template>
  <div class="rounded-2xl border border-white/10 bg-[hsl(0,0%,10%)] p-4 sm:p-5">
    <div class="grid grid-cols-[minmax(0,1fr)_clamp(7rem,28vw,15rem)] gap-4 sm:gap-5">
      <div class="min-w-0 self-center space-y-2">
        <p class="break-words text-xl font-semibold text-white sm:text-2xl">
          {{ preview.title }}
        </p>
        <p v-if="preview.hasArtist" class="break-words text-sm text-gray-400 sm:text-base">
          {{ preview.artist }}
        </p>
      </div>

      <div class="aspect-square justify-self-end overflow-hidden rounded-2xl bg-[hsl(0,0%,14%)]">
        <img
          v-if="preview.hasCover"
          :src="item.thumbnail"
          :alt="preview.title"
          class="h-full w-full object-cover"
        />
        <div v-else class="flex h-full w-full items-center justify-center p-4 text-center text-xs text-gray-500">
          No artwork
        </div>
      </div>

      <div
        class="col-span-2 overflow-hidden rounded-2xl bg-[hsl(0,0%,14%)]"
        :style="{ '--preview-player-height': preview.playerHeight }"
      >
        <iframe
          v-if="preview.hasSpotifyEmbed"
          :src="preview.spotifyEmbedUrl"
          frameborder="0"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          class="block h-[var(--preview-player-height)] w-full"
        />
        <div v-else class="flex h-[var(--preview-player-height)] items-center px-4 text-sm text-gray-500">
          Spotify preview appears after a Spotify URL is available.
        </div>
      </div>
    </div>
  </div>
</template>
