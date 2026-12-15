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
            <h4 class="fw-bold text-center text-primary mb-1">สมัครสมาชิกผู้ใช้งาน</h4>
            <p class="text-muted text-center small mb-4">กรอกข้อมูลด้านล่างเพื่อสร้างบัญชีเข้าใช้งานระบบ Lost & Found</p>

            <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>

            <form @submit.prevent="handleRegister">
              <div class="mb-3">
                <label class="form-label fw-semibold">ประเภทบัญชี / ตำแหน่ง *</label>
                <select v-model="form.role" class="form-select" required>
                  <option value="customer">ผู้ใช้งานทั่วไป (Customer)</option>
                  <option value="staff">เจ้าหน้าที่จุดบริการ (Staff)</option>
                </select>
                <div class="form-text small text-muted">
                  * <strong>Customer:</strong> สำหรับแจ้งของหาย / แจ้งพบของ และติดตามสถานะ<br />
                  * <strong>Staff:</strong> สำหรับเจ้าหน้าที่จุดบริการในการรับเรื่องและตรวจสอบคำร้องขอรับคืน
                </div>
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

            <!-- ข้อความด้านล่างปุ่มสมัครสมาชิก -->
            <div class="text-center mt-4 pt-3 border-top small">
              <div class="text-muted mb-1">
                มีบัญชีผู้ใช้งานอยู่แล้ว?
                <router-link to="/login" class="fw-semibold text-decoration-none">เข้าสู่ระบบที่นี่</router-link>
              </div>
              <div class="text-muted" style="font-size: 0.78rem;">
                เมื่อกดยืนยันการสมัครสมาชิก ถือว่าคุณยอมรับเงื่อนไขการใช้งานและนโยบายการคุ้มครองข้อมูลส่วนบุคคลของระบบ
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
