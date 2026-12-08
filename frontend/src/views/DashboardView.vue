<script setup>
import { ref, computed, onMounted } from 'vue'
import api, { getImageUrl } from '../api/axios'

const loading = ref(true)
const period = ref('MONTHLY')
const tableMode = ref('items') // 'items' | 'claims'

const stats = ref({
  counts: { total_items: 0, total_lost: 0, total_found: 0, open_items: 0, pending_claim_items: 0, claimed_items: 0 },
  claimStats: { total_claims: 0, pending_claims: 0 },
  totalUsers: 0,
  returnRate: 0,
  byCategory: [],
  monthlyRows: []
})
const items = ref([])
const claims = ref([])
const categories = ref([])
const recentLogs = ref([])

// ค้นหาในตารางด้านล่าง
const searchQuery = ref('')

// State สำหรับ Modal แก้ไขรายละเอียดรายการสิ่งของ
const editingItem = ref(null)
const editForm = ref({})
const editImageFile = ref(null)
const savingEdit = ref(false)

async function loadDashboard() {
  loading.value = true
  try {
    const [statsRes, itemsRes, catRes, claimsRes, logsRes] = await Promise.all([
      api.get('/admin/stats'),
      api.get('/items'),
      api.get('/categories'),
      api.get('/claims'),
      api.get('/admin/audit-logs')
    ])
    stats.value = statsRes.data
    items.value = itemsRes.data
    categories.value = catRes.data
    claims.value = claimsRes.data
    recentLogs.value = logsRes.data.slice(0, 6)
  } finally {
    loading.value = false
  }
}

// คำนวณสัดส่วนหมวดหมู่สำหรับ Donut Chart (3 อันดับแรก + อื่นๆ)
const donutSegments = computed(() => {
  const palette = ['#7c3aed', '#ec4899', '#f59e0b', '#0ea5e9']
  const list = stats.value.byCategory.filter((c) => Number(c.count) > 0)
  const total = list.reduce((sum, c) => sum + Number(c.count), 0)

  if (total === 0) {
    return [
      { name: 'ยังไม่มีข้อมูล', percent: 100, color: '#e2e8f0', dashArray: '251.2 251.2', dashOffset: 0 }
    ]
  }

  const top3 = list.slice(0, 3)
  const circumference = 2 * Math.PI * 40 // r = 40 -> ~251.2
  let cumulativePercent = 0

  return top3.map((cat, idx) => {
    const pct = Math.round((Number(cat.count) / total) * 100)
    const strokeLen = (pct / 100) * circumference
    const offset = -((cumulativePercent / 100) * circumference)
    cumulativePercent += pct
    return {
      name: cat.name.split('/')[0].trim(),
      percent: pct,
      color: palette[idx % palette.length],
      dashArray: `${strokeLen} ${circumference}`,
      dashOffset: offset
    }
  })
})

// สร้างจุดกราฟเส้นโค้ง 6 เดือน (Smooth Curve)
const chartMonths = computed(() => {
  const defaults = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
  if (stats.value.monthlyRows?.length >= 2) {
    return stats.value.monthlyRows.map((r) => r.month_label)
  }
  return defaults
})

const filteredItems = computed(() => {
  if (!searchQuery.value) return items.value
  const kw = searchQuery.value.toLowerCase()
  return items.value.filter(
    (i) =>
      i.tracking_code?.toLowerCase().includes(kw) ||
      i.title?.toLowerCase().includes(kw) ||
      i.location?.toLowerCase().includes(kw) ||
      i.reporter_name?.toLowerCase().includes(kw)
  )
})

function toDatetimeLocal(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function openEditModal(item) {
  editingItem.value = item
  editImageFile.value = null
  editForm.value = {
    type: item.type,
    title: item.title,
    category_id: item.category_id || '',
    location: item.location,
    incident_date: toDatetimeLocal(item.incident_date),
    description: item.description || '',
    secret_details: item.secret_details || '',
    status: item.status,
    handover_to_name: item.handover_to_name || '',
    handover_note: item.handover_note || ''
  }
}

async function saveItemChanges() {
  if (!editingItem.value) return
  savingEdit.value = true
  try {
    const fd = new FormData()
    Object.entries(editForm.value).forEach(([k, v]) => {
      if (v !== null && v !== undefined) fd.append(k, v)
    })
    if (editImageFile.value) fd.append('image', editImageFile.value)

    await api.put(`/items/${editingItem.value.id}`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    editingItem.value = null
    await loadDashboard()
  } catch (err) {
    alert(err.response?.data?.message || 'บันทึกไม่สำเร็จ')
  } finally {
    savingEdit.value = false
  }
}

async function deleteItem(item) {
  if (!confirm(`ยืนยันการลบรายการ [${item.tracking_code}] "${item.title}"?`)) return
  await api.delete(`/items/${item.id}`)
  await loadDashboard()
}

async function quickReviewClaim(claim, status, completeHandover = false) {
  const note = prompt(
    status === 'approved' ? 'ระบุหมายเหตุการอนุมัติ:' : 'ระบุเหตุผลที่ปฏิเสธ:',
    claim.staff_note || ''
  )
  if (note === null) return
  await api.put(`/claims/${claim.id}/review`, {
    status,
    staff_note: note,
    complete_handover: completeHandover
  })
  await loadDashboard()
}

function statusPill(status) {
  const map = {
    claimed: { text: 'ส่งมอบคืนแล้ว', cls: 'bg-success text-white' },
    open: { text: 'กำลังดำเนินการ', cls: 'bg-info text-white' },
    pending_claim: { text: 'รอตรวจคำร้อง', cls: 'bg-warning text-dark' },
    closed: { text: 'ปิดเคส', cls: 'bg-secondary text-white' }
  }
  return map[status] || { text: status, cls: 'bg-secondary text-white' }
}

function logBadgeStyle(idx) {
  const styles = [
    { bg: '#ec4899', icon: 'bi-bag-check-fill' },
    { bg: '#7c3aed', icon: 'bi-box-seam-fill' },
    { bg: '#0ea5e9', icon: 'bi-shield-check' },
    { bg: '#f59e0b', icon: 'bi-person-check-fill' }
  ]
  return styles[idx % styles.length]
}

onMounted(loadDashboard)
</script>

<template>
  <div class="dashboard-bg py-4">
    <div class="container-fluid px-3 px-lg-4" style="max-width: 1440px;">
      <!-- Top Bar -->
      <div class="card border-0 shadow-sm rounded-3 mb-4 bg-white">
        <div class="card-body py-3 px-4 d-flex justify-content-between align-items-center">
          <h5 class="fw-bold mb-0 text-dark">Dashboard</h5>
          <div class="d-flex gap-2">
            <router-link to="/admin/categories" class="btn btn-sm btn-light border text-muted">
              <i class="bi bi-tags me-1"></i>หมวดหมู่
            </router-link>
            <router-link to="/admin/users" class="btn btn-sm btn-light border text-muted">
              <i class="bi bi-people me-1"></i>ผู้ใช้งาน
            </router-link>
            <button @click="loadDashboard" class="btn btn-sm btn-light border fw-semibold">
              <i class="bi bi-arrow-clockwise me-1"></i>รีเฟรช
            </button>
          </div>
        </div>
      </div>

      <!-- ROW 1: Overview Chart Card (Left) + Category Donut Card (Right) -->
      <div class="row g-4 mb-4">
        <!-- Left 8 Cols -->
        <div class="col-lg-8">
          <div class="card border-0 shadow-sm rounded-3 h-100 bg-white">
            <div class="card-body p-4 d-flex flex-column">
              <!-- Card Header -->
              <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                <div>
                  <h6 class="fw-bold mb-0 text-dark">Dashboard</h6>
                  <small class="text-muted">Overview of Latest Month (Lost & Found)</small>
                </div>
                <div class="d-flex gap-3 small fw-semibold">
                  <button
                    v-for="t in ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']"
                    :key="t"
                    type="button"
                    @click="period = t"
                    class="btn btn-link btn-sm p-0 text-decoration-none period-tab"
                    :class="period === t ? 'active-tab' : 'text-muted'"
                  >
                    {{ t }}
                  </button>
                </div>
              </div>

              <!-- KPI + Smooth SVG Chart -->
              <div class="row align-items-center my-auto py-2">
                <div class="col-md-4 mb-3 mb-md-0">
                  <div class="mb-3">
                    <h2 class="fw-bold mb-0 text-dark">{{ stats.counts.total_items || 0 }} รายการ</h2>
                    <small class="text-muted">รายการแจ้งของหายและพบของทั้งหมด</small>
                  </div>
                  <div class="mb-3">
                    <h3 class="fw-bold mb-0 text-dark">{{ stats.counts.claimed_items || 0 }}</h3>
                    <small class="text-muted">ส่งมอบคืนเจ้าของสำเร็จ</small>
                  </div>
                  <router-link to="/report" class="btn btn-pink rounded-pill px-4 py-2 fw-semibold shadow-sm">
                    ดูสรุป / แจ้งรายการใหม่
                  </router-link>
                </div>

                <div class="col-md-8">
                  <div class="d-flex justify-content-end gap-3 small mb-2">
                    <span><span class="legend-dot" style="background: #06b6d4;"></span>พบของ (Found)</span>
                    <span><span class="legend-dot" style="background: #f59e0b;"></span>ของหาย (Lost)</span>
                  </div>
                  <!-- Smooth Dual Curve SVG Chart -->
                  <svg viewBox="0 0 500 175" class="w-100" style="max-height: 195px; overflow: visible;">
                    <defs>
                      <linearGradient id="gradPink" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#ec4899" stop-opacity="0.28" />
                        <stop offset="100%" stop-color="#ec4899" stop-opacity="0.0" />
                      </linearGradient>
                      <linearGradient id="gradOrange" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.22" />
                        <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.0" />
                      </linearGradient>
                    </defs>

                    <!-- Grid lines -->
                    <line x1="20" y1="30" x2="480" y2="30" stroke="#f1f5f9" stroke-width="1" />
                    <line x1="20" y1="70" x2="480" y2="70" stroke="#f1f5f9" stroke-width="1" />
                    <line x1="20" y1="110" x2="480" y2="110" stroke="#f1f5f9" stroke-width="1" />
                    <line x1="20" y1="145" x2="480" y2="145" stroke="#e2e8f0" stroke-width="1" />

                    <!-- Orange Area & Curve -->
                    <path
                      d="M 25 142 C 70 115, 110 70, 155 75 C 200 80, 235 105, 280 80 C 325 55, 365 40, 405 55 C 440 68, 460 110, 475 142 L 25 142 Z"
                      fill="url(#gradOrange)"
                    />
                    <path
                      d="M 25 142 C 70 115, 110 70, 155 75 C 200 80, 235 105, 280 80 C 325 55, 365 40, 405 55 C 440 68, 460 110, 475 142"
                      fill="none"
                      stroke="#f59e0b"
                      stroke-width="2.5"
                    />

                    <!-- Pink Area & Curve -->
                    <path
                      d="M 25 142 C 65 130, 100 95, 140 100 C 185 105, 230 130, 285 112 C 335 95, 375 38, 415 50 C 445 60, 462 115, 475 142 L 25 142 Z"
                      fill="url(#gradPink)"
                    />
                    <path
                      d="M 25 142 C 65 130, 100 95, 140 100 C 185 105, 230 130, 285 112 C 335 95, 375 38, 415 50 C 445 60, 462 115, 475 142"
                      fill="none"
                      stroke="#ec4899"
                      stroke-width="2.5"
                    />

                    <!-- Highlight Data Points -->
                    <circle cx="280" cy="80" r="4.5" fill="#f59e0b" stroke="#fff" stroke-width="2" />
                    <circle cx="415" cy="50" r="4.5" fill="#ec4899" stroke="#fff" stroke-width="2" />

                    <!-- X-Axis Month Labels -->
                    <text
                      v-for="(m, i) in chartMonths"
                      :key="m + i"
                      :x="35 + i * 85"
                      y="165"
                      font-size="11"
                      fill="#94a3b8"
                      text-anchor="middle"
                    >
                      {{ m }}
                    </text>
                  </svg>
                </div>
              </div>

              <!-- Bottom 4 Mini Metrics -->
              <div class="row g-3 pt-3 mt-3 border-top">
                <div class="col-6 col-md-3 d-flex align-items-center gap-2">
                  <div class="mini-circle" style="background: #ec4899;">
                    <i class="bi bi-check2-circle text-white"></i>
                  </div>
                  <div>
                    <div class="small text-muted">ส่งมอบคืนแล้ว</div>
                    <div class="fw-bold text-dark">{{ stats.counts.claimed_items || 0 }} รายการ</div>
                  </div>
                </div>
                <div class="col-6 col-md-3 d-flex align-items-center gap-2">
                  <div class="mini-circle" style="background: #7c3aed;">
                    <i class="bi bi-hourglass-split text-white"></i>
                  </div>
                  <div>
                    <div class="small text-muted">รอตรวจคำร้อง</div>
                    <div class="fw-bold text-dark">{{ stats.claimStats.pending_claims || 0 }} รายการ</div>
                  </div>
                </div>
                <div class="col-6 col-md-3 d-flex align-items-center gap-2">
                  <div class="mini-circle" style="background: #0ea5e9;">
                    <i class="bi bi-box-seam text-white"></i>
                  </div>
                  <div>
                    <div class="small text-muted">กำลังดำเนินการ</div>
                    <div class="fw-bold text-dark">{{ stats.counts.open_items || 0 }} รายการ</div>
                  </div>
                </div>
                <div class="col-6 col-md-3 d-flex align-items-center gap-2">
                  <div class="mini-circle" style="background: #f59e0b;">
                    <i class="bi bi-people text-white"></i>
                  </div>
                  <div>
                    <div class="small text-muted">สมาชิกทั้งหมด</div>
                    <div class="fw-bold text-dark">{{ stats.totalUsers || 0 }} บัญชี</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right 4 Cols: Category Donut Chart -->
        <div class="col-lg-4">
          <div class="card border-0 shadow-sm rounded-3 h-100 bg-white">
            <div class="card-body p-4 d-flex flex-column justify-content-between">
              <h6 class="fw-bold text-dark mb-3">สัดส่วนหมวดหมู่สิ่งของ (Category)</h6>

              <div class="text-center my-3">
                <svg viewBox="0 0 110 110" style="width: 175px; height: 175px; transform: rotate(-90deg);">
                  <circle cx="55" cy="55" r="40" fill="none" stroke="#f1f5f9" stroke-width="14" />
                  <circle
                    v-for="(seg, idx) in donutSegments"
                    :key="idx"
                    cx="55"
                    cy="55"
                    r="40"
                    fill="none"
                    :stroke="seg.color"
                    stroke-width="14"
                    :stroke-dasharray="seg.dashArray"
                    :stroke-dashoffset="seg.dashOffset"
                  />
                </svg>
              </div>

              <div class="row text-center g-2 pt-2">
                <div v-for="(seg, idx) in donutSegments" :key="idx" class="col">
                  <div class="fw-bold fs-5 text-dark mb-0">{{ seg.percent }}%</div>
                  <div class="small text-muted text-truncate">
                    <span class="legend-dot" :style="{ background: seg.color }"></span>{{ seg.name }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ROW 2: 4 Colored Gradient KPI Cards -->
      <div class="row g-4 mb-4">
        <div class="col-sm-6 col-xl-3">
          <div class="card border-0 shadow-sm rounded-3 text-white kpi-pink h-100">
            <div class="card-body p-4 d-flex flex-column justify-content-between">
              <div class="small fw-semibold opacity-90 mb-3">Return Rate</div>
              <div class="d-flex justify-content-between align-items-end">
                <svg width="48" height="28" viewBox="0 0 48 28" fill="rgba(255,255,255,0.65)">
                  <rect x="2" y="14" width="5" height="14" rx="1" />
                  <rect x="11" y="6" width="5" height="22" rx="1" />
                  <rect x="20" y="11" width="5" height="17" rx="1" />
                  <rect x="29" y="3" width="5" height="25" rx="1" />
                  <rect x="38" y="9" width="5" height="19" rx="1" />
                </svg>
                <div class="text-end">
                  <h3 class="fw-bold mb-0">{{ stats.returnRate }}%</h3>
                  <small class="opacity-75">อัตราส่งมอบคืนสำเร็จ</small>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card border-0 shadow-sm rounded-3 text-white kpi-purple h-100">
            <div class="card-body p-4 d-flex flex-column justify-content-between">
              <div class="small fw-semibold opacity-90 mb-3">Total Items</div>
              <div class="d-flex justify-content-between align-items-end">
                <div>
                  <h3 class="fw-bold mb-0">{{ stats.counts.total_items || 0 }} รายการ</h3>
                </div>
                <svg width="70" height="30" viewBox="0 0 70 30">
                  <path d="M0 25 Q 18 12, 35 18 T 70 6 L 70 30 L 0 30 Z" fill="rgba(255,255,255,0.3)" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card border-0 shadow-sm rounded-3 text-white kpi-blue h-100">
            <div class="card-body p-4 d-flex flex-column justify-content-between">
              <div class="small fw-semibold opacity-90 mb-3">Active Cases</div>
              <div class="d-flex justify-content-between align-items-end">
                <div>
                  <h3 class="fw-bold mb-1">{{ stats.counts.open_items || 0 }} ชิ้น</h3>
                  <span class="badge bg-white text-primary rounded-pill small px-2">กำลังประกาศตามหา</span>
                </div>
                <svg width="65" height="28" viewBox="0 0 65 28" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="2.2">
                  <polyline points="2,24 18,14 34,19 48,7 63,13" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card border-0 shadow-sm rounded-3 text-white kpi-orange h-100">
            <div class="card-body p-4 d-flex flex-column justify-content-between">
              <div class="small fw-semibold opacity-90 mb-3">Registered Users</div>
              <div class="d-flex justify-content-between align-items-end">
                <svg width="48" height="28" viewBox="0 0 48 28" fill="rgba(255,255,255,0.65)">
                  <rect x="2" y="10" width="5" height="18" rx="1" />
                  <rect x="11" y="4" width="5" height="24" rx="1" />
                  <rect x="20" y="13" width="5" height="15" rx="1" />
                  <rect x="29" y="7" width="5" height="21" rx="1" />
                  <rect x="38" y="11" width="5" height="17" rx="1" />
                </svg>
                <div class="text-end">
                  <h3 class="fw-bold mb-0">{{ stats.totalUsers || 0 }} บัญชี</h3>
                  <small class="opacity-75">สมาชิกในระบบ</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ROW 3: Recent Activities (Left 4 Cols) + Item & Claim Management Table (Right 8 Cols) -->
      <div class="row g-4">
        <!-- Left 4 Cols: Recent Activities -->
        <div class="col-lg-4">
          <div class="card border-0 shadow-sm rounded-3 h-100 bg-white">
            <div class="card-body p-4">
              <h6 class="fw-bold text-dark mb-4">Recent Activities</h6>

              <div v-if="!recentLogs.length" class="text-muted small">ยังไม่มีประวัติกิจกรรม</div>

              <div v-for="(log, idx) in recentLogs" :key="log.id" class="d-flex align-items-start gap-3 mb-3 pb-2">
                <small class="text-muted pt-1" style="min-width: 42px;">
                  {{ new Date(log.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) }}
                </small>
                <div class="activity-icon flex-shrink-0" :style="{ background: logBadgeStyle(idx).bg }">
                  <i class="bi text-white" :class="logBadgeStyle(idx).icon"></i>
                </div>
                <div class="small">
                  <div class="fw-bold text-dark">{{ log.action }}</div>
                  <div class="text-muted">{{ log.details }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right 8 Cols: Item & Claim Management Table -->
        <div class="col-lg-8">
          <div class="card border-0 shadow-sm rounded-3 h-100 bg-white">
            <div class="card-body p-4">
              <!-- Table Header & Controls -->
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                  <h6 class="fw-bold text-dark mb-0">
                    {{ tableMode === 'items' ? 'Item Status (จัดการรายการสิ่งของ)' : 'Claim Requests (จัดการคำร้องขอรับคืน)' }}
                  </h6>
                  <small class="text-muted">ตรวจสอบข้อมูลลับ แก้ไขรายละเอียด และอัปเดตสถานะทั้งหมด</small>
                </div>

                <div class="d-flex flex-wrap align-items-center gap-2">
                  <div class="btn-group btn-group-sm">
                    <button
                      type="button"
                      class="btn"
                      :class="tableMode === 'items' ? 'btn-dark' : 'btn-outline-secondary'"
                      @click="tableMode = 'items'"
                    >
                      รายการสิ่งของ ({{ items.length }})
                    </button>
                    <button
                      type="button"
                      class="btn"
                      :class="tableMode === 'claims' ? 'btn-dark' : 'btn-outline-secondary'"
                      @click="tableMode = 'claims'"
                    >
                      คำร้องขอรับคืน ({{ claims.length }})
                    </button>
                  </div>

                  <router-link to="/report" class="btn btn-sm btn-pink fw-semibold px-3">
                    + แจ้งรายการ
                  </router-link>

                  <input
                    v-if="tableMode === 'items'"
                    v-model="searchQuery"
                    type="text"
                    class="form-control form-control-sm bg-light"
                    style="width: 180px;"
                    placeholder="ค้นหารหัส, สิ่งของ..."
                  />
                </div>
              </div>

              <!-- TABLE 1: ITEMS MANAGEMENT -->
              <div v-if="tableMode === 'items'" class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead class="dark-thead">
                    <tr>
                      <th>TRACKING</th>
                      <th>ITEM / CATEGORY</th>
                      <th>LOCATION / TYPE</th>
                      <th>SECRET / REPORTER</th>
                      <th>STATUS</th>
                      <th class="text-center">EDIT</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="!filteredItems.length">
                      <td colspan="6" class="text-center py-4 text-muted">ไม่พบข้อมูลรายการ</td>
                    </tr>
                    <tr v-for="item in filteredItems" :key="item.id">
                      <td class="fw-bold text-dark text-nowrap">{{ item.tracking_code }}</td>
                      <td>
                        <div class="d-flex align-items-center gap-2">
                          <img
                            v-if="item.image_url"
                            :src="getImageUrl(item.image_url)"
                            class="rounded object-fit-cover border"
                            style="width: 38px; height: 38px;"
                          />
                          <div>
                            <router-link :to="`/items/${item.id}`" class="fw-semibold text-dark text-decoration-none">
                              {{ item.title }}
                            </router-link>
                            <div class="small text-muted">{{ item.category_name || 'ทั่วไป' }}</div>
                          </div>
                        </div>
                      </td>
                      <td class="small">
                        <span class="badge me-1" :class="item.type === 'found' ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'">
                          {{ item.type === 'found' ? 'พบของ' : 'ของหาย' }}
                        </span>
                        <div class="text-muted mt-1">{{ item.location }}</div>
                      </td>
                      <td class="small">
                        <div class="fw-semibold text-dark">{{ item.reporter_name }}</div>
                        <div v-if="item.secret_details" class="text-danger text-truncate" style="max-width: 160px;" :title="item.secret_details">
                          <i class="bi bi-shield-lock-fill me-1"></i>{{ item.secret_details }}
                        </div>
                        <div v-else class="text-muted">-</div>
                      </td>
                      <td>
                        <span class="badge rounded-pill px-2 py-1" :class="statusPill(item.status).cls">
                          {{ statusPill(item.status).text }}
                        </span>
                      </td>
                      <td class="text-center text-nowrap">
                        <button @click="openEditModal(item)" class="btn btn-sm btn-light border me-1" title="แก้ไขรายละเอียด">
                          <i class="bi bi-pencil-square"></i>
                        </button>
                        <button @click="deleteItem(item)" class="btn btn-sm btn-light border text-danger" title="ลบรายการ">
                          <i class="bi bi-trash"></i>
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- TABLE 2: CLAIMS MANAGEMENT -->
              <div v-else class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead class="dark-thead">
                    <tr>
                      <th>ITEM</th>
                      <th>CLAIMANT</th>
                      <th>PROOF & SECRET</th>
                      <th>STATUS</th>
                      <th class="text-center">ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="!claims.length">
                      <td colspan="5" class="text-center py-4 text-muted">ยังไม่มีคำร้องขอรับคืน</td>
                    </tr>
                    <tr v-for="c in claims" :key="c.id">
                      <td class="small">
                        <router-link :to="`/items/${c.item_id}`" class="fw-bold text-decoration-none">
                          {{ c.tracking_code }}
                        </router-link>
                        <div>{{ c.item_title }}</div>
                      </td>
                      <td class="small">
                        <div class="fw-bold">{{ c.claimant_name }}</div>
                        <div class="text-muted">{{ c.claimant_phone || '-' }}</div>
                      </td>
                      <td class="small">
                        <div>{{ c.proof_description }}</div>
                        <div v-if="c.secret_details" class="text-danger">ข้อมูลลับ: {{ c.secret_details }}</div>
                      </td>
                      <td>
                        <span
                          class="badge rounded-pill"
                          :class="c.status === 'approved' ? 'bg-success' : c.status === 'rejected' ? 'bg-danger' : 'bg-warning text-dark'"
                        >
                          {{ c.status }}
                        </span>
                      </td>
                      <td class="text-center text-nowrap">
                        <button @click="quickReviewClaim(c, 'approved', true)" class="btn btn-sm btn-success me-1" title="อนุมัติและส่งมอบคืน">
                          <i class="bi bi-check-lg"></i>
                        </button>
                        <button @click="quickReviewClaim(c, 'rejected', false)" class="btn btn-sm btn-outline-danger" title="ปฏิเสธ">
                          <i class="bi bi-x-lg"></i>
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- MODAL แก้ไขรายละเอียดรายการสิ่งของ (Admin Full Editor) -->
      <div v-if="editingItem" class="modal fade show d-block" style="background: rgba(15, 23, 42, 0.55)">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
          <div class="modal-content border-0 shadow rounded-4">
            <div class="modal-header text-white" style="background: #334155;">
              <h5 class="modal-title fw-bold">
                <i class="bi bi-pencil-square me-2"></i>แก้ไขรายละเอียด [{{ editingItem.tracking_code }}]
              </h5>
              <button type="button" class="btn-close btn-close-white" @click="editingItem = null"></button>
            </div>

            <div class="modal-body p-4">
              <form id="adminEditItemForm" @submit.prevent="saveItemChanges" class="row g-3">
                <div class="col-md-4">
                  <label class="form-label small fw-bold">ประเภทการแจ้ง</label>
                  <select v-model="editForm.type" class="form-select">
                    <option value="lost">ของหาย (Lost)</option>
                    <option value="found">พบของ (Found)</option>
                  </select>
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-bold">สถานะเคส</label>
                  <select v-model="editForm.status" class="form-select">
                    <option value="open">กำลังดำเนินการ (open)</option>
                    <option value="pending_claim">รอตรวจคำร้อง (pending_claim)</option>
                    <option value="claimed">ส่งมอบคืนแล้ว (claimed)</option>
                    <option value="closed">ปิดเคส (closed)</option>
                  </select>
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-bold">หมวดหมู่</label>
                  <select v-model="editForm.category_id" class="form-select">
                    <option value="">-- ไม่ระบุหมวดหมู่ --</option>
                    <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                  </select>
                </div>

                <div class="col-md-12">
                  <label class="form-label small fw-bold">ชื่อสิ่งของ *</label>
                  <input v-model="editForm.title" type="text" class="form-control" required />
                </div>

                <div class="col-md-7">
                  <label class="form-label small fw-bold">สถานที่ *</label>
                  <input v-model="editForm.location" type="text" class="form-control" required />
                </div>
                <div class="col-md-5">
                  <label class="form-label small fw-bold">วันและเวลา *</label>
                  <input v-model="editForm.incident_date" type="datetime-local" class="form-control" required />
                </div>

                <div class="col-12">
                  <label class="form-label small fw-bold">รายละเอียดทั่วไป</label>
                  <textarea v-model="editForm.description" rows="2" class="form-control"></textarea>
                </div>

                <div class="col-12">
                  <label class="form-label small fw-bold text-danger">
                    <i class="bi bi-shield-lock-fill me-1"></i>ข้อมูลลับเฉพาะตัว (Anti-Fraud Masking)
                  </label>
                  <textarea v-model="editForm.secret_details" rows="2" class="form-control border-warning"></textarea>
                </div>

                <div class="col-md-6">
                  <label class="form-label small fw-bold text-success">ชื่อผู้รับมอบคืน</label>
                  <input v-model="editForm.handover_to_name" type="text" class="form-control" />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-bold text-success">หมายเหตุการส่งมอบ</label>
                  <input v-model="editForm.handover_note" type="text" class="form-control" />
                </div>

                <div class="col-12">
                  <label class="form-label small fw-bold">เปลี่ยนรูปภาพประกอบ (เว้นว่างหากใช้รูปเดิม)</label>
                  <input type="file" accept="image/*" @change="e => editImageFile = e.target.files[0]" class="form-control form-control-sm" />
                </div>
              </form>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-light border" @click="editingItem = null">ยกเลิก</button>
              <button :disabled="savingEdit" type="submit" form="adminEditItemForm" class="btn btn-pink fw-bold px-4">
                {{ savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-bg {
  background-color: #f1f5f9;
  min-height: calc(100vh - 60px);
}

.period-tab {
  font-size: 0.78rem;
  letter-spacing: 0.4px;
  border-bottom: 2px solid transparent;
  padding-bottom: 4px !important;
}
.period-tab.active-tab {
  color: #ec4899 !important;
  border-bottom: 2px solid #ec4899;
}

.btn-pink {
  background-color: #ec4899;
  border-color: #ec4899;
  color: #fff;
}
.btn-pink:hover {
  background-color: #db2777;
  border-color: #db2777;
  color: #fff;
}

.legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 5px;
}

.mini-circle {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.activity-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 4 Colored Gradient KPI Cards */
.kpi-pink {
  background: linear-gradient(135deg, #ec4899 0%, #db2777 100%);
}
.kpi-purple {
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
}
.kpi-blue {
  background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
}
.kpi-orange {
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
}

/* Dark Table Header */
.dark-thead th {
  background-color: #334155;
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.4px;
  border: none;
  padding-top: 12px;
  padding-bottom: 12px;
}
.dark-thead th:first-child {
  border-top-left-radius: 6px;
}
.dark-thead th:last-child {
  border-top-right-radius: 6px;
}
</style>