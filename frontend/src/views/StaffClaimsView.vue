<script setup>
import { ref, onMounted } from 'vue'
import api, { getImageUrl } from '../api/axios'

const claims = ref([])
const statusFilter = ref('pending')
const loading = ref(true)

async function fetchClaims() {
  loading.value = true
  try {
    const res = await api.get('/claims', { params: { status: statusFilter.value } })
    claims.value = res.data
  } finally {
    loading.value = false
  }
}

async function reviewClaim(claim, status, completeHandover = false) {
  const note = prompt(
    status === 'approved'
      ? 'ระบุหมายเหตุการอนุมัติ (เช่น ตรวจสอบบัตรประชาชนเรียบร้อย):'
      : 'ระบุเหตุผลที่ปฏิเสธคำร้อง:',
    ''
  )
  if (note === null) return

  try {
    await api.put(`/claims/${claim.id}/review`, {
      status,
      staff_note: note,
      complete_handover: completeHandover
    })
    alert('บันทึกผลการตรวจสอบเรียบร้อย')
    fetchClaims()
  } catch (err) {
    alert(err.response?.data?.message || 'เกิดข้อผิดพลาด')
  }
}

onMounted(fetchClaims)
</script>

<template>
  <div class="container py-4">
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h4 class="fw-bold mb-0"><i class="bi bi-clipboard-check me-2 text-primary"></i>ตรวจสอบคำร้องขอรับคืน</h4>
      <select v-model="statusFilter" @change="fetchClaims" class="form-select w-auto">
        <option value="pending">รอตรวจสอบ (Pending)</option>
        <option value="approved">อนุมัติแล้ว (Approved)</option>
        <option value="rejected">ปฏิเสธแล้ว (Rejected)</option>
        <option value="">ทั้งหมด</option>
      </select>
    </div>

    <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>

    <div v-else-if="!claims.length" class="alert alert-light text-center shadow-sm">ไม่มีรายการคำร้องในสถานะนี้</div>

    <div v-else class="row g-3">
      <div v-for="c in claims" :key="c.id" class="col-12">
        <div class="card border-0 shadow-sm">
          <div class="card-body">
            <div class="row g-3">
              <div class="col-md-5 border-end">
                <div class="small text-muted">ข้อมูลทรัพย์สิน</div>
                <h6 class="fw-bold mb-1">
                  <router-link :to="`/items/${c.item_id}`">[{{ c.tracking_code }}] {{ c.item_title }}</router-link>
                </h6>
                <div class="alert alert-warning py-2 px-3 small mb-0 mt-2">
                  <strong>ข้อมูลลับของทรัพย์สิน:</strong> {{ c.secret_details || 'ไม่ได้ระบุข้อมูลลับ' }}
                </div>
              </div>

              <div class="col-md-4">
                <div class="small text-muted">หลักฐานจากผู้ขอรับคืน: <strong>{{ c.claimant_name }}</strong> ({{ c.claimant_phone || '-' }})</div>
                <p class="mb-2 mt-1">{{ c.proof_description }}</p>
                <a v-if="c.proof_image_url" :href="getImageUrl(c.proof_image_url)" target="_blank" class="btn btn-sm btn-outline-secondary">
                  <i class="bi bi-image me-1"></i>ดูรูปหลักฐานแนบ
                </a>
              </div>

              <div class="col-md-3 d-flex flex-column justify-content-center gap-2">
                <template v-if="c.status === 'pending'">
                  <button @click="reviewClaim(c, 'approved', true)" class="btn btn-success btn-sm fw-bold">
                    <i class="bi bi-check2-all me-1"></i>อนุมัติ & ส่งมอบคืนทันที
                  </button>
                  <button @click="reviewClaim(c, 'approved', false)" class="btn btn-outline-success btn-sm">
                    <i class="bi bi-check me-1"></i>อนุมัติ (รอผู้รับมารับของ)
                  </button>
                  <button @click="reviewClaim(c, 'rejected', false)" class="btn btn-outline-danger btn-sm">
                    <i class="bi bi-x me-1"></i>ปฏิเสธคำร้อง
                  </button>
                </template>
                <div v-else class="text-center">
                  <span class="badge fs-6" :class="c.status === 'approved' ? 'bg-success' : 'bg-danger'">
                    {{ c.status.toUpperCase() }}
                  </span>
                  <div class="small text-muted mt-1">{{ c.staff_note }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>