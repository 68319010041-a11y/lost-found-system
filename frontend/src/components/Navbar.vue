<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useLocaleStore } from '../stores/locale'

const auth = useAuthStore()
const locale = useLocaleStore()
const router = useRouter()
const showLogoutModal = ref(false)

function confirmLogout() {
  showLogoutModal.value = false
  auth.logout()
  router.push('/login')
}

function handleKeydown(e) {
  if (e.key === 'Escape' && showLogoutModal.value) {
    showLogoutModal.value = false
  }
}

onMounted(() => {
  document.documentElement.lang = locale.lang
  window.addEventListener('keydown', handleKeydown)
})
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))

function roleBadgeClass(role) {
  switch (role) {
    case 'SuperAdmin': return 'bg-danger'
    case 'Admin': return 'bg-warning text-dark'
    case 'staff': return 'bg-info text-dark'
    default: return 'bg-secondary'
  }
}
</script>

<template>
  <nav class="navbar navbar-expand-lg navbar-dark bg-primary shadow-sm sticky-top d-print-none">
    <div class="container">
      <router-link class="navbar-brand fw-bold d-flex align-items-center" to="/">
        <i class="bi bi-search-heart-fill me-2 fs-4"></i>
        <span>Lost & Found</span>
      </router-link>

      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav">
        <span class="navbar-toggler-icon"></span>
      </button>

      <div class="collapse navbar-collapse" id="mainNav">
        <ul class="navbar-nav me-auto mb-2 mb-lg-0">
          <li class="nav-item">
            <router-link class="nav-link" active-class="active fw-semibold" to="/">
              <i class="bi bi-grid me-1"></i>{{ locale.t('nav_all_items') }}
            </router-link>
          </li>

          <li class="nav-item" v-if="auth.isAuthenticated">
            <router-link class="nav-link" active-class="active fw-semibold" to="/report">
              <i class="bi bi-plus-circle me-1"></i>{{ locale.t('nav_report') }}
            </router-link>
          </li>

          <li class="nav-item" v-if="auth.isAuthenticated">
            <router-link class="nav-link" active-class="active fw-semibold" to="/my-activity">
              <i class="bi bi-card-checklist me-1"></i>{{ locale.t('nav_my_activity') }}
            </router-link>
          </li>

          <li class="nav-item" v-if="auth.isStaffOrAbove">
            <router-link class="nav-link" active-class="active fw-semibold" to="/staff/claims">
              <i class="bi bi-clipboard-check me-1"></i>{{ locale.t('nav_staff_claims') }}
            </router-link>
          </li>

          <li class="nav-item" v-if="auth.isAdminOrAbove">
            <router-link class="nav-link" active-class="active fw-semibold" to="/admin/dashboard">
              <i class="bi bi-speedometer2 me-1"></i>{{ locale.t('nav_admin_dashboard') }}
            </router-link>
          </li>

          <li class="nav-item dropdown" v-if="auth.isAdminOrAbove">
            <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown">
              <i class="bi bi-gear-fill me-1"></i>{{ locale.t('nav_system_manage') }}
            </a>
            <ul class="dropdown-menu">
              <li>
                <router-link class="dropdown-item" to="/admin/dashboard">
                  <i class="bi bi-speedometer2 me-2"></i>{{ locale.t('nav_admin_dashboard') }}
                </router-link>
              </li>
              <li>
                <router-link class="dropdown-item" to="/admin/categories">
                  <i class="bi bi-tags me-2"></i>{{ locale.t('nav_manage_categories') }}
                </router-link>
              </li>
              <li>
                <router-link class="dropdown-item" to="/admin/users">
                  <i class="bi bi-people me-2"></i>{{ locale.t('nav_manage_users') }}
                </router-link>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <router-link class="dropdown-item" to="/admin/audit-logs">
                  <i class="bi bi-shield-check me-2"></i>{{ locale.t('nav_audit_logs') }}
                </router-link>
              </li>
            </ul>
          </li>
        </ul>

        <div class="d-flex align-items-center gap-2 flex-wrap">
          <!-- ปุ่มเปลี่ยนภาษา TH / EN -->
          <div class="btn-group btn-group-sm lang-switcher me-1" role="group" aria-label="Language switcher">
            <button
              type="button"
              class="btn fw-bold px-2"
              :class="locale.lang === 'th' ? 'btn-light text-primary' : 'btn-outline-light'"
              @click="locale.setLang('th')"
            >
              TH
            </button>
            <button
              type="button"
              class="btn fw-bold px-2"
              :class="locale.lang === 'en' ? 'btn-light text-primary' : 'btn-outline-light'"
              @click="locale.setLang('en')"
            >
              EN
            </button>
          </div>

          <template v-if="auth.isAuthenticated">
            <router-link to="/profile" class="btn btn-outline-light btn-sm d-flex align-items-center gap-2">
              <i class="bi bi-person-circle"></i>
              <span>{{ auth.user.full_name }}</span>
              <span class="badge" :class="roleBadgeClass(auth.role)">{{ auth.role }}</span>
              <span class="small opacity-75 d-none d-xl-inline">{{ locale.t('nav_edit_profile') }}</span>
            </router-link>
            <button @click="showLogoutModal = true" class="btn btn-light btn-sm text-danger fw-semibold">
              <i class="bi bi-box-arrow-right me-1"></i>{{ locale.t('btn_logout_short') }}
            </button>
          </template>
          <template v-else>
            <router-link to="/login" class="btn btn-outline-light btn-sm">{{ locale.t('btn_login') }}</router-link>
            <router-link to="/register" class="btn btn-light btn-sm text-primary fw-semibold">{{ locale.t('btn_register') }}</router-link>
          </template>
        </div>
      </div>
    </div>
  </nav>

  <!-- Modal ยืนยันการออกจากระบบ -->
  <Teleport to="body">
    <div
      v-if="showLogoutModal"
      class="logout-backdrop d-flex align-items-center justify-content-center p-3"
      @click.self="showLogoutModal = false"
    >
      <div class="logout-card bg-white rounded-4 shadow-lg position-relative overflow-hidden">
        <div class="bg-danger" style="height: 4px;"></div>
        <button
          type="button"
          class="btn-close position-absolute top-0 end-0 m-3 small"
          aria-label="Close"
          @click="showLogoutModal = false"
        ></button>

        <div class="p-4 pt-4 text-center">
          <div class="logout-icon-ring mx-auto mb-3">
            <i class="bi bi-box-arrow-right fs-3 text-danger"></i>
          </div>

          <h5 class="fw-bold text-dark mb-1">{{ locale.t('logout_title') }}</h5>
          <p class="small text-muted mb-3">{{ locale.t('logout_subtitle') }}</p>

          <div class="bg-light border rounded-3 mb-4 d-flex align-items-center justify-content-between text-start px-3 py-2">
            <div class="d-flex align-items-center gap-2 text-truncate">
              <div
                class="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                style="width: 36px; height: 36px; font-size: 0.95rem;"
              >
                {{ auth.user?.full_name?.charAt(0)?.toUpperCase() || 'U' }}
              </div>
              <div class="text-truncate">
                <div class="fw-semibold text-dark small text-truncate">{{ auth.user?.full_name }}</div>
                <div class="text-muted" style="font-size: 0.75rem;">@{{ auth.user?.username }}</div>
              </div>
            </div>
            <span class="badge ms-2 flex-shrink-0" :class="roleBadgeClass(auth.role)">
              {{ auth.role }}
            </span>
          </div>

          <div class="row g-2">
            <div class="col-6">
              <button
                type="button"
                class="btn btn-light border w-100 py-2 rounded-3 fw-semibold text-secondary"
                @click="showLogoutModal = false"
              >
                {{ locale.t('btn_cancel') }}
              </button>
            </div>
            <div class="col-6">
              <button
                type="button"
                class="btn btn-danger w-100 py-2 rounded-3 fw-semibold text-nowrap shadow-sm"
                @click="confirmLogout"
              >
                <i class="bi bi-box-arrow-right me-1"></i>{{ locale.t('btn_confirm_logout') }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.logout-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(4px);
  z-index: 1060;
  animation: fadeIn 0.16s ease-out;
}

.logout-card {
  width: 100%;
  max-width: 400px;
  animation: popIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.logout-icon-ring {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background-color: #fee2e2;
  border: 6px solid #fef2f2;
  display: flex;
  align-items: center;
  justify-content: center;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes popIn {
  from { opacity: 0; transform: scale(0.94) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
</style>