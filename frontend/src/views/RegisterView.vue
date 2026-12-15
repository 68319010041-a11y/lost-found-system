<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()

const form = ref({
  username: '',
  email: '',
  full_name: '',
  phone: '',
  password: '',
  role: 'customer'
})
const error = ref('')
const loading = ref(false)

async function handleRegister() {
  error.value = ''
  loading.value = true
  try {
    await auth.register(form.value)
    alert('สมัครสมาชิกสำเร็จ! กรุณาเข้าสู่ระบบ')
    router.push('/login')
  } catch (err) {
    error.value = err.response?.data?.message || `เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ (${err.message})`
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="container py-5">
    <div class="row justify-content-center">
      <div class="col-md-6">
        <div class="card border-0 shadow-sm">
          <div class="card-body p-4">
            <h4 class="fw-bold text-center text-primary mb-4">สมัครสมาชิก</h4>
            <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>
            <form @submit.prevent="handleRegister">
              <div class="mb-3">
                <label class="form-label fw-semibold">ประเภทบัญชี / ตำแหน่ง *</label>
                <select v-model="form.role" class="form-select" required>
                  <option value="customer">ผู้ใช้งานทั่วไป (Customer)</option>
                  <option value="staff">เจ้าหน้าที่จุดบริการ (Staff)</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label">ชื่อ-นามสกุล *</label>
                <input v-model="form.full_name" type="text" class="form-control" required />
              </div>
              <div class="row g-2 mb-3">
                <div class="col-md-6">
                  <label class="form-label">ชื่อผู้ใช้ (Username) *</label>
                  <input v-model="form.username" type="text" class="form-control" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label">เบอร์โทรศัพท์</label>
                  <input v-model="form.phone" type="text" class="form-control" />
                </div>
              </div>
              <div class="mb-3">
                <label class="form-label">อีเมล *</label>
                <input v-model="form.email" type="email" class="form-control" required />
              </div>
              <div class="mb-4">
                <label class="form-label">รหัสผ่าน (อย่างน้อย 6 ตัวอักษร) *</label>
                <input v-model="form.password" type="password" minlength="6" class="form-control" required />
              </div>
              <button :disabled="loading" type="submit" class="btn btn-primary w-100 fw-bold py-2">
                {{ loading ? 'กำลังบันทึก...' : 'ยืนยันการสมัครสมาชิก' }}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
