<script setup>
import { ref, computed, onMounted } from 'vue'
import api, { getImageUrl } from '../api/axios'
import { useAuthStore } from '../stores/auth'
import { useLocaleStore } from '../stores/locale'

const auth = useAuthStore()
const locale = useLocaleStore()

const allItems = ref([])
const categories = ref([])
const loading = ref(true)
const viewMode = ref('grid')

const filters = ref({
  q: '',
  type: '',
  category_id: '',
  status: ''
})

async function fetchData() {
  loading.value = true
  try {
    const [catRes, itemRes] = await Promise.all([
      api.get('/categories'),
      api.get('/items', { params: { public_only: '1' } })
    ])
    categories.value = catRes.data
    allItems.value = itemRes.data.filter((item) => !['claimed', 'closed'].includes(item.status))
  } finally {
    loading.value = false
  }
}

const filteredItems = computed(() => {
  return allItems.value.filter((item) => {
    if (filters.value.type && item.type !== filters.value.type) return false
    if (filters.value.category_id && String(item.category_id) !== String(filters.value.category_id)) return false
    if (filters.value.status && item.status !== filters.value.status) return false
    if (filters.value.q) {
      const kw = filters.value.q.toLowerCase()
      const matchTitle = item.title?.toLowerCase().includes(kw)
      const matchCode = item.tracking_code?.toLowerCase().includes(kw)
      const matchLoc = item.location?.toLowerCase().includes(kw)
      const matchDesc = item.description?.toLowerCase().includes(kw)
      if (!matchTitle && !matchCode && !matchLoc && !matchDesc) return false
    }
    return true
  })
})

const counts = computed(() => ({
  all: allItems.value.length,
  lost: allItems.value.filter((i) => i.type === 'lost').length,
  found: allItems.value.filter((i) => i.type === 'found').length
}))

function setTypeTab(type) {
  filters.value.type = type
}

function resetFilters() {
  filters.value = { q: '', type: '', category_id: '', status: '' }
}

function statusBadge(status) {
  const map = {
    open: { text: locale.t('status_open'), cls: 'bg-primary-subtle text-primary border border-primary-subtle' },
    pending_claim: { text: locale.t('status_pending_claim'), cls: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle' },
    claimed: { text: locale.t('status_claimed'), cls: 'bg-success-subtle text-success border border-success-subtle' },
    closed: { text: locale.t('status_closed'), cls: 'bg-secondary-subtle text-secondary border border-secondary-subtle' }
  }
  return map[status] || { text: status, cls: 'bg-secondary-subtle text-secondary' }
}

function formatDate(d) {
  return new Date(d).toLocaleDateString(locale.lang === 'th' ? 'th-TH' : 'en-US')
}

onMounted(fetchData)
</script>

<template>
  <div class="container py-4">
    <!-- Clean Minimal Header -->
    <div class="card border-0 shadow-sm rounded-4 mb-4 overflow-hidden bg-white">
      <div class="card-body p-4 p-lg-5 d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-4">
        <div>
          <span class="badge bg-primary-subtle text-primary rounded-pill px-3 py-2 mb-2 fw-semibold">
            <i class="bi bi-shield-check me-1"></i>{{ locale.t('hero_badge') }}
          </span>
          <h2 class="fw-bold text-dark mb-2">{{ locale.t('hero_title') }}</h2>
          <p class="text-muted mb-0">{{ locale.t('hero_desc') }}</p>
        </div>
        <div class="d-flex flex-wrap gap-2 flex-shrink-0">
          <router-link
            :to="auth.isAuthenticated ? '/report?type=lost' : '/login'"
            class="btn btn-danger px-4 py-2 rounded-3 fw-semibold shadow-sm"
          >
            <i class="bi bi-exclamation-circle me-1"></i>{{ locale.t('btn_report_lost') }}
          </router-link>
          <router-link
            :to="auth.isAuthenticated ? '/report?type=found' : '/login'"
            class="btn btn-success px-4 py-2 rounded-3 fw-semibold shadow-sm"
          >
            <i class="bi bi-hand-thumbs-up me-1"></i>{{ locale.t('btn_report_found') }}
          </router-link>
        </div>
      </div>
    </div>

    <!-- Filter & View Controls -->
    <div class="card border-0 shadow-sm rounded-4 mb-4 bg-white">
      <div class="card-body p-3 p-md-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 mb-3 border-bottom">
          <div class="nav nav-pills gap-1">
            <button
              type="button"
              class="nav-link rounded-pill px-3 py-1 small fw-semibold"
              :class="filters.type === '' ? 'active' : 'text-secondary bg-light'"
              @click="setTypeTab('')"
            >
              {{ locale.t('tab_all') }} <span class="badge bg-white text-dark ms-1">{{ counts.all }}</span>
            </button>
            <button
              type="button"
              class="nav-link rounded-pill px-3 py-1 small fw-semibold"
              :class="filters.type === 'lost' ? 'active bg-danger' : 'text-secondary bg-light'"
              @click="setTypeTab('lost')"
            >
              {{ locale.t('tab_lost') }} <span class="badge bg-white text-danger ms-1">{{ counts.lost }}</span>
            </button>
            <button
              type="button"
              class="nav-link rounded-pill px-3 py-1 small fw-semibold"
              :class="filters.type === 'found' ? 'active bg-success' : 'text-secondary bg-light'"
              @click="setTypeTab('found')"
            >
              {{ locale.t('tab_found') }} <span class="badge bg-white text-success ms-1">{{ counts.found }}</span>
            </button>
          </div>

          <div class="d-flex align-items-center gap-2">
            <span class="small text-muted d-none d-sm-inline">{{ locale.t('view_label') }}</span>
            <div class="btn-group btn-group-sm">
              <button
                type="button"
                class="btn"
                :class="viewMode === 'grid' ? 'btn-primary' : 'btn-outline-secondary'"
                @click="viewMode = 'grid'"
              >
                <i class="bi bi-grid-fill"></i>
              </button>
              <button
                type="button"
                class="btn"
                :class="viewMode === 'table' ? 'btn-primary' : 'btn-outline-secondary'"
                @click="viewMode = 'table'"
              >
                <i class="bi bi-list-ul"></i>
              </button>
            </div>
          </div>
        </div>

        <div class="row g-2 align-items-center">
          <div class="col-md-5">
            <div class="input-group">
              <span class="input-group-text bg-light border-end-0 text-muted">
                <i class="bi bi-search"></i>
              </span>
              <input
                v-model="filters.q"
                type="text"
                class="form-control bg-light border-start-0"
                :placeholder="locale.t('search_placeholder')"
              />
            </div>
          </div>
          <div class="col-md-3">
            <select v-model="filters.category_id" class="form-select bg-light">
              <option value="">{{ locale.t('cat_all') }}</option>
              <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </div>
          <div class="col-md-2">
            <select v-model="filters.status" class="form-select bg-light">
              <option value="">{{ locale.t('status_all') }}</option>
              <option value="open">{{ locale.t('status_open') }}</option>
              <option value="pending_claim">{{ locale.t('status_pending_claim') }}</option>
            </select>
          </div>
          <div class="col-md-2">
            <button
              type="button"
              @click="resetFilters"
              class="btn btn-outline-secondary w-100"
              :disabled="!filters.q && !filters.type && !filters.category_id && !filters.status"
            >
              <i class="bi bi-arrow-counterclockwise me-1"></i>{{ locale.t('btn_reset_filter') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="text-center py-5">
      <div class="spinner-border text-primary"></div>
      <div class="small text-muted mt-2">{{ locale.t('loading_items') }}</div>
    </div>

    <!-- Empty State -->
    <div v-else-if="filteredItems.length === 0" class="card border-0 shadow-sm rounded-4 p-5 text-center bg-white">
      <div class="text-muted mb-2"><i class="bi bi-inbox fs-1"></i></div>
      <h6 class="fw-bold text-dark">{{ locale.t('empty_items_title') }}</h6>
      <p class="small text-muted mb-3">{{ locale.t('empty_items_desc') }}</p>
      <div>
        <button @click="resetFilters" class="btn btn-sm btn-outline-primary rounded-pill px-3">
          {{ locale.t('btn_show_all') }}
        </button>
      </div>
    </div>

    <!-- VIEW 1: GRID CARDS -->
    <div v-else-if="viewMode === 'grid'" class="row g-4">
      <div v-for="item in filteredItems" :key="item.id" class="col-md-6 col-lg-4">
        <div class="card h-100 border-0 shadow-sm rounded-4 overflow-hidden item-card bg-white">
          <div class="position-relative bg-light border-bottom" style="height: 190px;">
            <img
              v-if="item.image_url"
              :src="getImageUrl(item.image_url)"
              class="w-100 h-100 object-fit-cover"
              alt="Item image"
            />
            <div v-else class="w-100 h-100 d-flex flex-column align-items-center justify-content-center text-muted">
              <i class="bi fs-1 opacity-50" :class="item.category_icon || 'bi-box-seam'"></i>
              <span class="small mt-1 opacity-75">{{ locale.t('no_image') }}</span>
            </div>

            <span
              class="badge position-absolute top-0 start-0 m-3 px-2 py-1 rounded-2 shadow-sm"
              :class="item.type === 'found' ? 'bg-success' : 'bg-danger'"
            >
              {{ item.type === 'found' ? locale.t('tab_found') : locale.t('tab_lost') }}
            </span>

            <span class="badge position-absolute top-0 end-0 m-3 px-2 py-1 rounded-2 bg-white shadow-sm" :class="statusBadge(item.status).cls">
              {{ statusBadge(item.status).text }}
            </span>
          </div>

          <div class="card-body p-3 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-center small mb-1">
              <span class="fw-semibold text-primary">{{ item.tracking_code }}</span>
              <span class="text-muted text-truncate ms-2" style="max-width: 160px;">
                <i class="bi me-1" :class="item.category_icon || 'bi-tag'"></i>{{ item.category_name || locale.t('general_cat') }}
              </span>
            </div>

            <h6 class="fw-bold text-dark mb-1 text-truncate" :title="item.title">{{ item.title }}</h6>

            <p class="text-muted small mb-3 line-clamp-2" style="min-height: 2.6em;">
              {{ item.description || locale.t('no_desc') }}
            </p>

            <div class="mt-auto pt-2 border-top small">
              <div class="d-flex align-items-center text-muted mb-1 text-truncate">
                <i class="bi bi-geo-alt-fill text-danger me-2 flex-shrink-0"></i>
                <span class="text-truncate">{{ item.location }}</span>
              </div>
              <div class="d-flex justify-content-between align-items-center mt-2">
                <span class="text-muted">
                  <i class="bi bi-calendar3 me-1"></i>{{ formatDate(item.incident_date) }}
                </span>
                <router-link :to="`/items/${item.id}`" class="btn btn-sm btn-primary rounded-pill px-3">
                  {{ locale.t('btn_details') }} <i class="bi bi-arrow-right ms-1"></i>
                </router-link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- VIEW 2: TABLE LIST -->
    <div v-else class="card border-0 shadow-sm rounded-4 overflow-hidden bg-white">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light small text-muted">
            <tr>
              <th class="ps-4">{{ locale.t('th_code_type') }}</th>
              <th>{{ locale.t('th_item') }}</th>
              <th>{{ locale.t('th_category') }}</th>
              <th>{{ locale.t('th_location_date') }}</th>
              <th>{{ locale.t('th_status') }}</th>
              <th class="text-end pe-4">{{ locale.t('th_manage') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in filteredItems" :key="item.id">
              <td class="ps-4 text-nowrap">
                <div class="fw-bold text-primary small">{{ item.tracking_code }}</div>
                <span
                  class="badge rounded-pill"
                  :class="item.type === 'found' ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'"
                >
                  {{ item.type === 'found' ? locale.t('tab_found') : locale.t('tab_lost') }}
                </span>
              </td>
              <td>
                <div class="d-flex align-items-center gap-3">
                  <img
                    v-if="item.image_url"
                    :src="getImageUrl(item.image_url)"
                    class="rounded-3 object-fit-cover border flex-shrink-0"
                    style="width: 48px; height: 48px;"
                  />
                  <div
                    v-else
                    class="rounded-3 bg-light border d-flex align-items-center justify-content-center text-muted flex-shrink-0"
                    style="width: 48px; height: 48px;"
                  >
                    <i class="bi" :class="item.category_icon || 'bi-box-seam'"></i>
                  </div>
                  <div>
                    <div class="fw-semibold text-dark">{{ item.title }}</div>
                    <div class="small text-muted text-truncate" style="max-width: 260px;">
                      {{ item.description || '-' }}
                    </div>
                  </div>
                </div>
              </td>
              <td class="small text-muted">{{ item.category_name || locale.t('general_cat') }}</td>
              <td class="small">
                <div><i class="bi bi-geo-alt text-danger me-1"></i>{{ item.location }}</div>
                <div class="text-muted">{{ formatDate(item.incident_date) }}</div>
              </td>
              <td>
                <span class="badge rounded-pill" :class="statusBadge(item.status).cls">
                  {{ statusBadge(item.status).text }}
                </span>
              </td>
              <td class="text-end pe-4">
                <router-link :to="`/items/${item.id}`" class="btn btn-sm btn-outline-primary rounded-pill px-3">
                  {{ locale.t('btn_view_info') }}
                </router-link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.item-card {
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.item-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 0.5rem 1.25rem rgba(15, 23, 42, 0.08) !important;
}
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>