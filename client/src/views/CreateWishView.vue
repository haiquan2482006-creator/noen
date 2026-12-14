<script setup>
import { RouterLink } from 'vue-router';
import TreeCardStudio from '../components/TreeCardStudio.vue';

defineProps({
  user: {
    type: Object,
    default: null,
  },
  token: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['request-login']);
</script>

<template>
  <div class="create-wish-page">
    <div class="back-bar">
      <RouterLink to="/" class="back-link">← Quay lại trang chủ</RouterLink>
    </div>

    <TreeCardStudio
      :user="user"
      :token="token"
      @request-login="emit('request-login')"
    />
  </div>
</template>

<style scoped>
.create-wish-page {
  padding-top: 1.75rem;
  min-height: 72vh;
}

.back-bar {
  margin-bottom: 0.5rem;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--gold-light);
  text-decoration: none;
  font-size: 0.92rem;
  font-weight: 600;
  padding: 0.45rem 0.95rem;
  border-radius: 999px;
  background: rgba(246, 196, 83, 0.12);
  border: 1px solid var(--border-gold);
  transition: background 0.2s ease, transform 0.15s ease;
}

.back-link:hover {
  background: rgba(246, 196, 83, 0.22);
  transform: translateX(-2px);
}
</style>
