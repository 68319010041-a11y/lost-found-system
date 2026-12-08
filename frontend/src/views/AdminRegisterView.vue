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
  confirm_password: '',
  invite_code: ''
})
const error = ref('')
const loading = ref(false)

async function handleAdminRegister() {
  error.value = ''
  if (form.value.password !== form.value.confirm_password) {
    error.value = 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน'
    return
  }

  loading.value = true
  try {
    await auth.registerAdmin({
      username: form.value.username,
      email: form.value.email,
      full_name: form.value.full_name,
      phone: form.value.phone,
      password: form.value.password,
      invite_code: form.value.invite_code
    })
    alert('ลงทะเบียนผู้ดูแลระบบ (Admin) สำเร็จ! กรุณาเข้าสู่ระบบ')
    router.push('/login')
  } catch (err) {
    error.value = err.response?.data?.message || `ลงทะเบียนไม่สำเร็จ (${err.message})`
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="container py-5">
    <div class="row justify-content-center">
      <div class="col-md-6">
        <div class="card border-0 shadow-sm border-top border-4 border-warning">
          <div class="card-body p-4">
            <div class="text-center mb-4">
              <span class="badge bg-warning text-dark mb-2 px-3 py-2">
                <i class="bi bi-shield-lock-fill me-1"></i>ADMIN REGISTRATION ONLY
              </span>
              <h4 class="fw-bold text-dark mb-1">ลงทะเบียนผู้ดูแลระบบ (Admin)</h4>
              <p class="text-muted small mb-0">สำหรับเจ้าหน้าที่ระดับผู้จัดการระบบที่มีรหัสเชิญเท่านั้น</p>
            </div>

            <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>

            <form @submit.prevent="handleAdminRegister">
              <div class="mb-3 p-3 bg-warning-subtle rounded border border-warning">
                <label class="form-label fw-bold text-dark small">
                  <i class="bi bi-key-fill me-1"></i>รหัสยืนยันสิทธิ์ผู้ดูแลระบบ (Admin Invite Code) *
                </label>
                <input
                  v-model="form.invite_code"
                  type="password"
                  class="form-control"
                  placeholder="กรอกรหัสลับสำหรับสร้างบัญชี Admin"
                  required
                />
                <div class="form-text small">รหัสทดสอบเริ่มต้นของระบบคือ: <code>ADMIN2026</code></div>
              </div>

              <div class="mb-3">
                <label class="form-label">ชื่อ-นามสกุลผู้ดูแลระบบ *</label>
                <input v-model="form.full_name" type="text" class="form-control" required />
              </div>

              <div class="row g-2 mb-3">
                <div class="col-md-6">
                  <label class="form-label">ชื่อผู้ใช้ (Username) *</label>
                  <input v-model="form.username" type="text" class="form-control" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label">เบอร์โทรศัพท์ติดต่อ</label>
                  <input v-model="form.phone" type="text" class="form-control" />
                </div>
              </div>

              <div class="mb-3">
                <label class="form-label">อีเมลทางการ *</label>
                <input v-model="form.email" type="email" class="form-control" required />
              </div>

              <div class="row g-2 mb-4">
                <div class="col-md-6">
                  <label class="form-label">รหัสผ่าน (อย่างน้อย 6 ตัว) *</label>
                  <input v-model="form.password" type="password" minlength="6" class="form-control" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label">ยืนยันรหัสผ่าน *</label>
                  <input v-model="form.confirm_password" type="password" minlength="6" class="form-control" required />
                </div>
              </div>

              <button :disabled="loading" type="submit" class="btn btn-dark w-100 fw-bold py-2">
                <i class="bi bi-person-plus-fill me-1"></i>
                {{ loading ? 'กำลังตรวจสอบสิทธิ์และบันทึก...' : 'สร้างบัญชีผู้ดูแลระบบ (Admin)' }}
              </button>
            </form>

            <div class="text-center mt-3 small">
              <router-link to="/login" class="text-decoration-none">กลับไปหน้าเข้าสู่ระบบ</router-link>
              <span class="mx-2 text-muted">|</span>
              <router-link to="/register" class="text-decoration-none text-muted">สมัครสมาชิกทั่วไป</router-link>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>