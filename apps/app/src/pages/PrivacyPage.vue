<script setup lang="ts">

import { useI18n } from '@/app/i18n'

const { t } = useI18n()

const SECTIONS = ['local', 'storage', 'analytics', 'thirdParty'] as const
</script>

<template>
  <div class="h-full overflow-y-auto bg-ink-950">
    <div class="mx-auto max-w-2xl px-5 py-10 sm:px-6 sm:py-14">
      <h1 class="text-2xl font-semibold text-ink-50 sm:text-3xl">{{ t('privacy.title') }}</h1>
      <p class="mt-3 text-sm leading-relaxed text-ink-300 sm:text-base">{{ t('privacy.tagline') }}</p>

      <section v-for="key in SECTIONS" :key="key" class="mt-10">
        <h2 class="text-sm font-semibold uppercase tracking-wide text-surge-400">
          {{ t(`privacy.${key}Title`) }}
        </h2>
        <p class="mt-3 text-sm leading-relaxed text-ink-300">{{ t(`privacy.${key}Body`) }}</p>
      </section>

    </div>
  </div>
</template>
