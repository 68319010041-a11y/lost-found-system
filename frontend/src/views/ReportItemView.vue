<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../api/axios'

const route = useRoute()
const router = useRouter()

const categories = ref([])
const loading = ref(false)
const imageFile = ref(null)
const createdResult = ref(null)

const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)

const form = ref({
  type: route.query.type === 'found' ? 'found' : 'lost',
  title: '',
  category_id: '',
  location: '',
  incident_date: nowLocal,
  description: '',
  secret_details: ''
})

onMounted(async () => {
  const res = await api.get('/categories')
  categories.value = res.data
})

function onFileChange(e) {
  imageFile.value = e.target.files[0] || null
}

async function handleSubmit() {
  loading.value = true
  try {
    const fd = new FormData()
    Object.entries(form.value).forEach(([k, v]) => {
      if (v !== '' && v !== null) fd.append(k, v)
    })
    if (imageFile.value) fd.append('image', imageFile.value)

    const res = await api.post('/items', fd, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    createdResult.value = res.data
  } catch (err) {
    alert(err.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="container py-4">
    <div class="row justify-content-center">
      <div class="col-lg-8">
        <!-- แสดงผลลัพธ์หลังแจ้งสำเร็จ + Smart Suggestion -->
        <div v-if="createdResult" class="card border-0 shadow-sm">
          <div class="card-body p-4 text-center">
            <i class="bi bi-check-circle-fill text-success display-4"></i>
            <h4 class="fw-bold mt-2">บันทึกรายการเรียบร้อยแล้ว!</h4>
            <p class="mb-3">รหัสติดตามรายการของคุณคือ <span class="badge bg-primary fs-6">{{ createdResult.tracking_code }}</span></p>

            <div v-if="createdResult.suggestions?.length" class="alert alert-info text-start mt-4">
              <h6 class="fw-bold"><i class="bi bi-lightbulb-fill me-1"></i>ระบบพบรายการที่อาจตรงกัน (Smart Suggestion):</h6>
              <ul class="mb-0">
                <li v-for="s in createdResult.suggestions" :key="s.id">
                  <router-link :to="`/items/${s.id}`" class="fw-semibold">
                    [{{ s.tracking_code }}] {{ s.title }}
                  </router-link>
                  — สถานที่: {{ s.location }}
                </li>
              </ul>
            </div>

            <div class="d-flex justify-content-center gap-2 mt-4">
              <router-link :to="`/items/${createdResult.id}`" class="btn btn-primary">ดูหน้ารายละเอียด</router-link>
              <router-link to="/" class="btn btn-outline-secondary">กลับหน้าหลัก</router-link>
            </div>
          </div>
        </div>

        <!-- ฟอร์มแจ้งของหาย / พบของ -->
        <div v-else class="card border-0 shadow-sm">
          <div class="card-body p-4">
            <h4 class="fw-bold mb-4">
              <i class="bi bi-pencil-square me-2 text-primary"></i>แจ้งของหาย / แจ้งพบของ
            </h4>

            <form @submit.prevent="handleSubmit">
              <div class="mb-3">
                <label class="form-label fw-bold">ประเภทการแจ้ง *</label>
                <div class="btn-group w-100">
                  <input type="radio" class="btn-check" id="typeLost" value="lost" v-model="form.type" />
                  <label class="btn btn-outline-danger" for="typeLost">
                    <i class="bi bi-exclamation-triangle me-1"></i>แจ้งของหาย (Lost)
                  </label>
                  <input type="radio" class="btn-check" id="typeFound" value="found" v-model="form.type" />
                  <label class="btn btn-outline-success" for="typeFound">
                    <i class="bi bi-check2-circle me-1"></i>แจ้งพบของ (Found)
                  </label>
                </div>
              </div>

              <div class="row g-3 mb-3">
                <div class="col-md-7">
                  <label class="form-label">ชื่อสิ่งของ *</label>
                  <input v-model="form.title" type="text" class="form-control" placeholder="เช่น โทรศัพท์มือถือ iPhone 15 สีดำ" required />
                </div>
                <div class="col-md-5">
                  <label class="form-label">หมวดหมู่</label>
                  <select v-model="form.category_id" class="form-select">
                    <option value="">-- เลือกหมวดหมู่ --</option>
                    <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                  </select>
                </div>
              </div>

              <div class="row g-3 mb-3">
                <div class="col-md-7">
                  <label class="form-label">สถานที่{{ form.type === 'lost' ? 'ที่ทำหาย' : 'ที่พบ' }} *</label>
                  <input v-model="form.location" type="text" class="form-control" placeholder="เช่น อาคารเรียนรวม ชั้น 2 ห้อง 204" required />
                </div>
                <div class="col-md-5">
                  <label class="form-label">วันและเวลาโดยประมาณ *</label>
                  <input v-model="form.incident_date" type="datetime-local" class="form-control" required />
                </div>
              </div>

              <div class="mb-3">
                <label class="form-label">รายละเอียดทั่วไป (แสดงบนหน้าเว็บสาธารณะ)</label>
                <textarea v-model="form.description" rows="3" class="form-control" placeholder="ระบุลักษณะภายนอก สี ยี่ห้อ"></textarea>
              </div>

              <div class="mb-3 p-3 bg-light rounded border">
                <label class="form-label fw-bold text-dark">
                  <i class="bi bi-shield-lock-fill text-warning me-1"></i>ข้อมูลลับเฉพาะตัว (Anti-Fraud Masking)
                </label>
                <textarea
                  v-model="form.secret_details"
                  rows="2"
                  class="form-control"
                  placeholder="เช่น เลขท้ายบัตร, ตำหนิเฉพาะจุด, รูปหน้าจอล็อก, สิ่งของด้านในกระเป๋า (ระบบจะซ่อนข้อมูลนี้จากบุคคลทั่วไป เพื่อใช้ตรวจสอบเจ้าของตัวจริง)"
                ></textarea>
              </div>

              <div class="mb-4">
                <label class="form-label">รูปภาพประกอบ (ถ้ามี, ไม่เกิน 5MB)</label>
                <input type="file" accept="image/*" @change="onFileChange" class="form-control" />
              </div>

              <button :disabled="loading" type="submit" class="btn btn-primary btn-lg w-100 fw-bold">
                {{ loading ? 'กำลังบันทึกข้อมูล...' : 'ส่งข้อมูลเข้าระบบ' }}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>