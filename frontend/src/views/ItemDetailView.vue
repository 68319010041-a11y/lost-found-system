<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import api, { getImageUrl } from '../api/axios'
import { useAuthStore } from '../stores/auth'
import QrTagModal from '../components/QrTagModal.vue'

const route = useRoute()
const auth = useAuthStore()

const item = ref(null)
const suggestions = ref([])
const claims = ref([])
const loading = ref(true)
const showQrModal = ref(false)

// ฟอร์มยื่นคำร้องขอรับคืน
const proofDescription = ref('')
const proofImage = ref(null)
const submittingClaim = ref(false)

// ฟอร์มส่งมอบคืนสำหรับ Staff
const handoverToName = ref('')
const handoverNote = ref('')
const submittingHandover = ref(false)

async function loadDetail() {
  loading.value = true
  try {
    const res = await api.get(`/items/${route.params.id}`)
    item.value = res.data.item
    suggestions.value = res.data.suggestions || []
    claims.value = res.data.claims || []
  } finally {
    loading.value = false
  }
}

watch(() => route.params.id, loadDetail)
onMounted(loadDetail)

async function submitClaim() {
  submittingClaim.value = true
  try {
    const fd = new FormData()
    fd.append('item_id', item.value.id)
    fd.append('proof_description', proofDescription.value)
    if (proofImage.value) fd.append('proof_image', proofImage.value)

    await api.post('/claims', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    alert('ส่งคำร้องขอรับคืนสำเร็จ!')
    proofDescription.value = ''
    proofImage.value = null
    await loadDetail()
  } catch (err) {
    alert(err.response?.data?.message || 'ส่งคำร้องไม่สำเร็จ')
  } finally {
    submittingClaim.value = false
  }
}

async function submitHandover() {
  if (!handoverToName.value) return
  submittingHandover.value = true
  try {
    await api.post(`/items/${item.value.id}/handover`, {
      handover_to_name: handoverToName.value,
      handover_note: handoverNote.value
    })
    alert('บันทึกการส่งมอบคืนสำเร็จ!')
    handoverToName.value = ''
    handoverNote.value = ''
    await loadDetail()
  } catch (err) {
    alert(err.response?.data?.message || 'บันทึกไม่สำเร็จ')
  } finally {
    submittingHandover.value = false
  }
}
</script>

<template>
  <div class="container py-4">
    <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>

    <div v-else-if="item" class="row g-4">
      <div class="col-lg-7">
        <div class="card border-0 shadow-sm">
          <div class="card-body p-4">
            <div class="d-flex justify-content-between align-items-start mb-3">
              <div>
                <span class="badge me-2" :class="item.type === 'found' ? 'bg-success' : 'bg-danger'">
                  {{ item.type === 'found' ? 'พบของ (FOUND)' : 'ของหาย (LOST)' }}
                </span>
                <span class="fw-bold text-primary">{{ item.tracking_code }}</span>
              </div>
              <button v-if="auth.isStaffOrAbove" @click="showQrModal = true" class="btn btn-sm btn-outline-dark">
                <i class="bi bi-qr-code me-1"></i>พิมพ์ QR Tag
              </button>
            </div>

            <h3 class="fw-bold mb-3">{{ item.title }}</h3>

            <div v-if="item.image_url" class="mb-3 text-center bg-light rounded p-2">
              <img :src="getImageUrl(item.image_url)" class="img-fluid rounded" style="max-height: 360px;" />
            </div>

            <p class="mb-3">{{ item.description || 'ไม่มีรายละเอียดเพิ่มเติม' }}</p>

            <!-- ข้อมูลลับ (เห็นเฉพาะ Staff หรือผู้แจ้ง) -->
            <div v-if="item.secret_details" class="alert alert-warning">
              <div class="fw-bold"><i class="bi bi-shield-lock-fill me-1"></i>ข้อมูลลับสำหรับยืนยันความเป็นเจ้าของ:</div>
              <div>{{ item.secret_details }}</div>
            </div>
            <div v-else-if="item.has_secret_details" class="alert alert-secondary py-2 small">
              <i class="bi bi-lock-fill me-1"></i>รายการนี้มีข้อมูลลับเฉพาะตัวบันทึกไว้ (แสดงเฉพาะเจ้าหน้าที่เพื่อตรวจสอบผู้ขอรับคืน)
            </div>

            <ul class="list-group list-group-flush border-top border-bottom my-3">
              <li class="list-group-item px-0"><strong>หมวดหมู่:</strong> {{ item.category_name || '-' }}</li>
              <li class="list-group-item px-0"><strong>สถานที่:</strong> {{ item.location }}</li>
              <li class="list-group-item px-0">
                <strong>วันเวลาที่เกิดเหตุ:</strong> {{ new Date(item.incident_date).toLocaleString('th-TH') }}
              </li>
              <li class="list-group-item px-0"><strong>ผู้แจ้งรายการ:</strong> {{ item.reporter_name }}</li>
              <li v-if="item.reporter_phone" class="list-group-item px-0">
                <strong>เบอร์ติดต่อผู้แจ้ง:</strong> {{ item.reporter_phone }}
              </li>
              <li v-if="item.handover_to_name" class="list-group-item px-0 text-success">
                <strong>ส่งมอบคืนให้แก่:</strong> {{ item.handover_to_name }}
                ({{ new Date(item.handover_at).toLocaleString('th-TH') }})
                <div v-if="item.handover_note" class="small text-muted">หมายเหตุ: {{ item.handover_note }}</div>
              </li>
            </ul>
          </div>
        </div>

        <!-- Smart Suggestions -->
        <div v-if="suggestions.length" class="card border-0 shadow-sm mt-4">
          <div class="card-body">
            <h5 class="fw-bold text-primary mb-3">
              <i class="bi bi-stars me-1"></i>รายการใกล้เคียงที่ระบบแนะนำ (Smart Match)
            </h5>
            <div class="list-group">
              <router-link
                v-for="s in suggestions"
                :key="s.id"
                :to="`/items/${s.id}`"
                class="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
              >
                <div>
                  <span class="badge me-2" :class="s.type === 'found' ? 'bg-success' : 'bg-danger'">
                    {{ s.type === 'found' ? 'พบของ' : 'ของหาย' }}
                  </span>
                  <strong>{{ s.title }}</strong>
                  <div class="small text-muted">{{ s.tracking_code }} • {{ s.location }}</div>
                </div>
                <i class="bi bi-chevron-right"></i>
              </router-link>
            </div>
          </div>
        </div>
      </div>

      <!-- คอลัมน์ขวา: ยื่นคำร้องขอรับคืน / จัดการส่งมอบสำหรับ Staff -->
      <div class="col-lg-5">
        <!-- กล่องส่งมอบคืนสำหรับ Staff -->
        <div v-if="auth.isStaffOrAbove && item.status !== 'claimed'" class="card border-0 shadow-sm mb-4 border-start border-4 border-success">
          <div class="card-body">
            <h5 class="fw-bold text-success mb-3">
              <i class="bi bi-box2-heart me-1"></i>บันทึกการส่งมอบคืน (เจ้าหน้าที่)
            </h5>
            <form @submit.prevent="submitHandover">
              <div class="mb-2">
                <label class="form-label small">ชื่อ-นามสกุลผู้รับมอบคืน *</label>
                <input v-model="handoverToName" type="text" class="form-control" required />
              </div>
              <div class="mb-3">
                <label class="form-label small">หมายเหตุ / เลขบัตรอ้างอิง</label>
                <input v-model="handoverNote" type="text" class="form-control" />
              </div>
              <button :disabled="submittingHandover" type="submit" class="btn btn-success w-100 fw-bold">
                ยืนยันการส่งมอบคืนและปิดเคส
              </button>
            </form>
          </div>
        </div>

        <!-- กล่องยื่นคำร้องขอรับคืนสำหรับผู้ใช้งาน -->
        <div v-if="item.status !== 'claimed' && item.status !== 'closed'" class="card border-0 shadow-sm mb-4">
          <div class="card-body">
            <h5 class="fw-bold mb-3">
              <i class="bi bi-hand-index-thumb me-1 text-primary"></i>
              {{ item.type === 'found' ? 'ยื่นคำร้องขอรับของคืน' : 'แจ้งเบาะแส / พบของชิ้นนี้' }}
            </h5>

            <div v-if="!auth.isAuthenticated" class="text-center py-3">
              <p class="text-muted small">กรุณาเข้าสู่ระบบเพื่อยื่นคำร้องยืนยันความเป็นเจ้าของ</p>
              <router-link :to="`/login?redirect=/items/${item.id}`" class="btn btn-primary btn-sm">เข้าสู่ระบบ</router-link>
            </div>

            <form v-else @submit.prevent="submitClaim">
              <div class="mb-3">
                <label class="form-label small">ระบุรายละเอียดยืนยันความเป็นเจ้าของ / ตำหนิเฉพาะ *</label>
                <textarea
                  v-model="proofDescription"
                  rows="3"
                  class="form-control"
                  placeholder="ระบุข้อมูลเชิงลึกที่ตรงกับทรัพย์สินชิ้นนี้..."
                  required
                ></textarea>
              </div>
              <div class="mb-3">
                <label class="form-label small">แนบรูปภาพหลักฐาน (เช่น รูปถ่ายคู่กับสิ่งของ, ใบเสร็จ)</label>
                <input type="file" accept="image/*" @change="e => proofImage = e.target.files[0]" class="form-control form-control-sm" />
              </div>
              <button :disabled="submittingClaim" type="submit" class="btn btn-primary w-100 fw-bold">
                ส่งคำร้องยืนยันข้อมูล
              </button>
            </form>
          </div>
        </div>

        <!-- รายการคำร้องที่เกี่ยวข้อง -->
        <div v-if="claims.length" class="card border-0 shadow-sm">
          <div class="card-body">
            <h6 class="fw-bold mb-3">ประวัติคำร้องของรายการนี้ ({{ claims.length }})</h6>
            <div v-for="c in claims" :key="c.id" class="border rounded p-2 mb-2 small">
              <div class="d-flex justify-content-between">
                <strong>{{ c.claimant_name }}</strong>
                <span
                  class="badge"
                  :class="c.status === 'approved' ? 'bg-success' : c.status === 'rejected' ? 'bg-danger' : 'bg-warning text-dark'"
                >
                  {{ c.status }}
                </span>
              </div>
              <p class="mb-1 mt-1">{{ c.proof_description }}</p>
              <div v-if="c.staff_note" class="text-muted">หมายเหตุเจ้าหน้าที่: {{ c.staff_note }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <QrTagModal v-if="item" :item="item" :show="showQrModal" @close="showQrModal = false" />
  </div>
</template>