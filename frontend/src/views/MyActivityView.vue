<script setup>
import { ref, onMounted } from 'vue'
import api from '../api/axios'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const myItems = ref([])
const myClaims = ref([])
const loading = ref(true)

onMounted(async () => {
  try {
    const [itemsRes, claimsRes] = await Promise.all([
      api.get('/items', { params: { mine: '1' } }),
      api.get('/claims')
    ])
    myItems.value = itemsRes.data
    myClaims.value = claimsRes.data
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container py-4">
    <!-- กล่องข้อมูลบัญชีผู้ใช้ + ปุ่มแก้ไขบัญชี -->
    <div class="card border-0 shadow-sm rounded-4 mb-4 bg-white">
      <div class="card-body p-4 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
        <div class="d-flex align-items-center gap-3">
          <div class="bg-primary-subtle text-primary rounded-circle d-flex align-items-center justify-content-center fw-bold fs-4 flex-shrink-0" style="width: 52px; height: 52px;">
            {{ auth.user?.full_name?.charAt(0)?.toUpperCase() || 'U' }}
          </div>
          <div>
            <h5 class="fw-bold mb-1">{{ auth.user?.full_name }}</h5>
            <div class="small text-muted">
              <i class="bi bi-envelope me-1"></i>{{ auth.user?.email }}
              <span class="mx-2">•</span>
              <i class="bi bi-telephone me-1"></i>{{ auth.user?.phone || 'ยังไม่ระบุเบอร์โทร' }}
            </div>
          </div>
        </div>
        <router-link to="/profile" class="btn btn-outline-primary rounded-pill px-4 fw-semibold">
          <i class="bi bi-pencil-square me-1"></i>แก้ไขข้อมูลบัญชี
        </router-link>
      </div>
    </div>

    <h5 class="fw-bold mb-3"><i class="bi bi-card-checklist me-2 text-primary"></i>รายการและคำร้องของฉัน</h5>

    <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>

    <div v-else class="row g-4">
      <div class="col-lg-6">
        <div class="card border-0 shadow-sm rounded-4 h-100 bg-white">
          <div class="card-header bg-white fw-bold py-3">รายการที่ฉันแจ้ง ({{ myItems.length }})</div>
          <div class="card-body">
            <div v-if="!myItems.length" class="text-muted small">ยังไม่มีรายการที่คุณแจ้ง</div>
            <div v-for="item in myItems" :key="item.id" class="border-bottom py-2 d-flex justify-content-between align-items-center">
              <div>
                <span class="badge me-1" :class="item.type === 'found' ? 'bg-success' : 'bg-danger'">
                  {{ item.type === 'found' ? 'พบของ' : 'ของหาย' }}
                </span>
                <router-link :to="`/items/${item.id}`" class="fw-bold text-decoration-none">{{ item.title }}</router-link>
                <div class="small text-muted">{{ item.tracking_code }} • สถานะ: {{ item.status }}</div>
              </div>
              <router-link :to="`/items/${item.id}`" class="btn btn-sm btn-outline-primary rounded-pill px-3">ดูรายละเอียด</router-link>
            </div>
          </div>
        </div>
      </div>

      <div class="col-lg-6">
        <div class="card border-0 shadow-sm rounded-4 h-100 bg-white">
          <div class="card-header bg-white fw-bold py-3">คำร้องขอรับคืนที่ฉันยื่น ({{ myClaims.length }})</div>
          <div class="card-body">
            <div v-if="!myClaims.length" class="text-muted small">ยังไม่มีคำร้องขอรับคืน</div>
            <div v-for="c in myClaims" :key="c.id" class="border-bottom py-2">
              <div class="d-flex justify-content-between">
                <router-link :to="`/items/${c.item_id}`" class="fw-bold text-decoration-none">
                  [{{ c.tracking_code }}] {{ c.item_title }}
                </router-link>
                <span
                  class="badge"
                  :class="c.status === 'approved' ? 'bg-success' : c.status === 'rejected' ? 'bg-danger' : 'bg-warning text-dark'"
                >
                  {{ c.status }}
                </span>
              </div>
              <div class="small text-muted mt-1">หลักฐาน: {{ c.proof_description }}</div>
              <div v-if="c.staff_note" class="small text-primary">ผลตรวจจากเจ้าหน้าที่: {{ c.staff_note }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>