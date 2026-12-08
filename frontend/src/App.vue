<script setup>
import { onMounted } from 'vue'
import Navbar from './components/Navbar.vue'
import { useAuthStore } from './stores/auth'
import { useLocaleStore } from './stores/locale'

const auth = useAuthStore()
const locale = useLocaleStore()

onMounted(() => {
  if (auth.token) auth.fetchMe()
})
</script>

<template>
  <div class="min-vh-100 d-flex flex-column app-wrapper">
    <Navbar />
    <main class="flex-grow-1">
      <router-view />
    </main>
    <footer class="bg-white border-top py-3 text-center small text-muted d-print-none mt-5">
      {{ locale.t('footer_text') }}
    </footer>
  </div>
</template>

<style>
body {
  font-family: 'IBM Plex Sans Thai', 'Leelawadee UI', 'Tahoma', sans-serif;
  background-color: #f8fafc;
  color: #1e293b;
}

input, textarea, select, .form-control, .form-select {
  font-family: 'Leelawadee UI', 'Tahoma', 'Segoe UI', sans-serif !important;
  line-height: 1.6 !important;
}

.app-wrapper {
  background-color: #f8fafc;
}

@media print {
  body * {
    visibility: hidden;
  }
  #printable-tag, #printable-tag * {
    visibility: visible;
  }
  #printable-tag {
    position: fixed;
    left: 0;
    top: 0;
    width: 100%;
  }
}
</style>