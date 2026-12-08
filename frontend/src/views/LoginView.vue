<script setup>
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useLocaleStore } from '../stores/locale'

const auth = useAuthStore()
const locale = useLocaleStore()
const router = useRouter()
const route = useRoute()

const username = ref('')
const password = ref('')
const showPassword = ref(false)
const rememberMe = ref(true)
const capsLockOn = ref(false)
const error = ref('')
const shakeCard = ref(false)
const loading = ref(false)

onMounted(() => {
  const savedUser = localStorage.getItem('lf_remember_user')
  if (savedUser) username.value = savedUser
})

function checkCapsLock(e) {
  if (e.getModifierState) {
    capsLockOn.value = e.getModifierState('CapsLock')
  }
}

async function handleLogin() {
  error.value = ''
  shakeCard.value = false
  loading.value = true
  try {
    await auth.login(username.value, password.value)
    if (rememberMe.value) {
      localStorage.setItem('lf_remember_user', username.value)
    } else {
      localStorage.removeItem('lf_remember_user')
    }
    router.push(route.query.redirect || '/')
  } catch (err) {
    error.value = err.response?.data?.message || (locale.isThai ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : 'Invalid username or password')
    shakeCard.value = true
    setTimeout(() => { shakeCard.value = false }, 500)
  } finally {
    loading.value = false
  }
}

function quickFill(u) {
  username.value = u
  password.value = '123456'
  error.value = ''
}
</script>

<template>
  <div class="login-stage position-relative overflow-hidden py-5 d-flex align-items-center">
    <!-- วงกลมลอยตัวด้านหลัง -->
    <div class="blob blob-1"></div>
    <div class="blob blob-2"></div>

    <div class="container position-relative" style="z-index: 2;">
      <div class="row justify-content-center">
        <div class="col-xl-10 col-lg-11">
          <div
            class="card border-0 shadow-lg rounded-4 overflow-hidden login-main-card"
            :class="{ 'shake-anim': shakeCard }"
          >
            <div class="row g-0">
              <!-- ฝั่งซ้าย: แบนเนอร์จุดเด่นของระบบ -->
              <div class="col-lg-5 brand-panel text-white p-4 p-md-5 d-flex flex-column justify-content-between position-relative overflow-hidden">
                <div class="panel-ring-1"></div>
                <div class="panel-ring-2"></div>

                <div class="position-relative" style="z-index: 2;">
                  <div class="d-inline-flex align-items-center gap-2 bg-white bg-opacity-15 px-3 py-1 rounded-pill small fw-semibold mb-4">
                    <i class="bi bi-stars text-warning"></i>
                    <span>Lost & Found System</span>
                  </div>

                  <h3 class="fw-bold mb-3 lh-base">
                    {{ locale.isThai ? 'ตามหาของสำคัญ และส่งคืนเจ้าของอย่างมั่นใจ' : 'Reconnect Lost Items With Their Rightful Owners' }}
                  </h3>
                  <p class="small text-white-50 mb-4">
                    {{ locale.isThai
                      ? 'ระบบบริหารจัดการของหายและของที่พบครบวงจร พร้อมระบบยืนยันตัวตนป้องกันการแอบอ้าง'
                      : 'Complete lost and found tracking platform with anti-fraud ownership verification.' }}
                  </p>
                </div>

                <div class="position-relative d-flex flex-column gap-3 my-auto" style="z-index: 2;">
                  <div class="feature-item d-flex align-items-center gap-3 p-2 rounded-3">
                    <div class="feature-icon"><i class="bi bi-shield-lock-fill"></i></div>
                    <div class="small">
                      <div class="fw-bold">{{ locale.isThai ? 'ปกปิดข้อมูลลับกันสวมรอย' : 'Anti-Fraud Masking' }}</div>
                      <div class="text-white-50" style="font-size: 0.78rem;">
                        {{ locale.isThai ? 'ซ่อนตำหนิเฉพาะตัวเพื่อคัดกรองเจ้าของจริง' : 'Hide unique marks to verify true owners' }}
                      </div>
                    </div>
                  </div>

                  <div class="feature-item d-flex align-items-center gap-3 p-2 rounded-3">
                    <div class="feature-icon"><i class="bi bi-magic"></i></div>
                    <div class="small">
                      <div class="fw-bold">{{ locale.isThai ? 'จับคู่เบาะแสอัตโนมัติ' : 'Smart Match Suggestions' }}</div>
                      <div class="text-white-50" style="font-size: 0.78rem;">
                        {{ locale.isThai ? 'แนะนำรายการที่หมวดหมู่และเวลาใกล้เคียงกัน' : 'Auto-suggest matching lost & found reports' }}
                      </div>
                    </div>
                  </div>

                  <div class="feature-item d-flex align-items-center gap-3 p-2 rounded-3">
                    <div class="feature-icon"><i class="bi bi-qr-code-scan"></i></div>
                    <div class="small">
                      <div class="fw-bold">{{ locale.isThai ? 'รหัสติดตาม & QR Tag' : 'Tracking Code & QR Tag' }}</div>
                      <div class="text-white-50" style="font-size: 0.78rem;">
                        {{ locale.isThai ? 'ตรวจสอบสถานะได้ทันทีตลอด 24 ชั่วโมง' : 'Track item status anytime with LF-code' }}
                      </div>
                    </div>
                  </div>
                </div>

                <div class="small text-white-50 pt-4 position-relative" style="z-index: 2;">
                  <i class="bi bi-check-circle-fill text-info me-1"></i>
                  {{ locale.isThai ? 'รองรับสิทธิ์การใช้งาน 4 ระดับ (RBAC)' : '4-Tier Role-Based Access Control' }}
                </div>
              </div>

              <!-- ฝั่งขวา: ฟอร์มเข้าสู่ระบบ -->
              <div class="col-lg-7 bg-white p-4 p-md-5">
                <div class="mb-4">
                  <h4 class="fw-bold text-dark mb-1">
                    {{ locale.isThai ? 'ยินดีต้อนรับกลับมา' : 'Welcome Back' }}
                  </h4>
                  <p class="text-muted small mb-0">{{ locale.t('login_header') }}</p>
                </div>

                <div v-if="error" class="alert alert-danger d-flex align-items-center py-2 px-3 rounded-3 small">
                  <i class="bi bi-exclamation-octagon-fill me-2 fs-6"></i>
                  <span>{{ error }}</span>
                </div>

                <form @submit.prevent="handleLogin">
                  <div class="mb-3">
                    <label class="form-label small fw-semibold text-secondary">{{ locale.t('label_username_email') }}</label>
                    <div class="input-group custom-input-group">
                      <span class="input-group-text bg-light border-end-0 text-muted">
                        <i class="bi bi-person"></i>
                      </span>
                      <input
                        v-model="username"
                        type="text"
                        class="form-control bg-light border-start-0 ps-0"
                        placeholder="username or email"
                        required
                      />
                    </div>
                  </div>

                  <div class="mb-2">
                    <div class="d-flex justify-content-between align-items-center">
                      <label class="form-label small fw-semibold text-secondary mb-1">{{ locale.t('label_password') }}</label>
                      <span v-if="capsLockOn" class="badge bg-warning-subtle text-warning-emphasis small">
                        <i class="bi bi-capslock-fill me-1"></i>Caps Lock เปิดอยู่
                      </span>
                    </div>
                    <div class="input-group custom-input-group">
                      <span class="input-group-text bg-light border-end-0 text-muted">
                        <i class="bi bi-lock"></i>
                      </span>
                      <input
                        v-model="password"
                        :type="showPassword ? 'text' : 'password'"
                        class="form-control bg-light border-start-0 border-end-0 ps-0"
                        placeholder="••••••••"
                        @keyup="checkCapsLock"
                        required
                      />
                      <button
                        type="button"
                        class="btn btn-light border border-start-0 text-muted"
                        @click="showPassword = !showPassword"
                        tabindex="-1"
                      >
                        <i class="bi" :class="showPassword ? 'bi-eye-slash' : 'bi-eye'"></i>
                      </button>
                    </div>
                  </div>

                  <div class="d-flex justify-content-between align-items-center mb-4 mt-2">
                    <div class="form-check">
                      <input class="form-check-input" type="checkbox" id="rememberUser" v-model="rememberMe" />
                      <label class="form-check-label small text-muted" for="rememberUser">
                        {{ locale.isThai ? 'จดจำชื่อผู้ใช้' : 'Remember username' }}
                      </label>
                    </div>
                  </div>

                  <button
                    :disabled="loading"
                    type="submit"
                    class="btn btn-primary w-100 py-2.5 fw-bold rounded-3 shadow-sm login-submit-btn d-flex align-items-center justify-content-center gap-2"
                  >
                    <span v-if="loading" class="spinner-border spinner-border-sm"></span>
                    <span>{{ loading ? locale.t('btn_checking') : locale.t('btn_login') }}</span>
                    <i v-if="!loading" class="bi bi-arrow-right"></i>
                  </button>
                </form>

                <!-- Quick-Fill Test Accounts แบบปุ่มการ์ด -->
                <div class="mt-4 pt-3 border-top">
                  <div class="small text-muted mb-2 text-center">{{ locale.t('quick_fill_hint') }}</div>
                  <div class="row g-2">
                    <div class="col-6 col-sm-3">
                      <button type="button" @click="quickFill('superadmin')" class="btn btn-outline-danger btn-sm w-100 role-chip">
                        <i class="bi bi-award-fill d-block fs-6"></i>
                        <span>SuperAdmin</span>
                      </button>
                    </div>
                    <div class="col-6 col-sm-3">
                      <button type="button" @click="quickFill('admin')" class="btn btn-outline-warning text-dark btn-sm w-100 role-chip">
                        <i class="bi bi-shield-fill-check d-block fs-6 text-warning"></i>
                        <span>Admin</span>
                      </button>
                    </div>
                    <div class="col-6 col-sm-3">
                      <button type="button" @click="quickFill('staff01')" class="btn btn-outline-info text-dark btn-sm w-100 role-chip">
                        <i class="bi bi-headset d-block fs-6 text-info"></i>
                        <span>staff</span>
                      </button>
                    </div>
                    <div class="col-6 col-sm-3">
                      <button type="button" @click="quickFill('customer01')" class="btn btn-outline-secondary btn-sm w-100 role-chip">
                        <i class="bi bi-person-fill d-block fs-6"></i>
                        <span>customer</span>
                      </button>
                    </div>
                  </div>
                </div>

                <!-- ลิงก์สมัครสมาชิก -->
                <div class="text-center mt-4 small">
                  <div>
                    {{ locale.t('no_account') }}
                    <router-link to="/register" class="fw-semibold text-decoration-none">{{ locale.t('register_general') }}</router-link>
                  </div>
                  <div class="mt-1">
                    <router-link to="/admin/register" class="text-warning-emphasis fw-semibold text-decoration-none">
                      <i class="bi bi-shield-lock me-1"></i>{{ locale.t('register_admin_link') }}
                    </router-link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-stage {
  min-height: calc(100vh - 120px);
}

/* วงกลมตกแต่งพื้นหลังลอยช้าๆ */
.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.45;
  z-index: 1;
  animation: floatBlob 9s ease-in-out infinite alternate;
}
.blob-1 {
  width: 340px;
  height: 340px;
  background: #93c5fd;
  top: -60px;
  left: -60px;
}
.blob-2 {
  width: 300px;
  height: 300px;
  background: #c4b5fd;
  bottom: -60px;
  right: -40px;
  animation-delay: 2s;
}

@keyframes floatBlob {
  from { transform: translate(0, 0) scale(1); }
  to { transform: translate(25px, 20px) scale(1.08); }
}

/* ฝั่งซ้าย Brand Panel */
.brand-panel {
  background: linear-gradient(145deg, #1d4ed8 0%, #2563eb 55%, #4f46e5 100%);
}
.panel-ring-1 {
  position: absolute;
  width: 240px;
  height: 240px;
  border-radius: 50%;
  border: 28px solid rgba(255, 255, 255, 0.07);
  top: -70px;
  right: -70px;
}
.panel-ring-2 {
  position: absolute;
  width: 180px;
  height: 180px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.06);
  bottom: -50px;
  left: -50px;
}

.feature-item {
  background: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(4px);
  transition: transform 0.2s ease, background 0.2s ease;
}
.feature-item:hover {
  transform: translateX(4px);
  background: rgba(255, 255, 255, 0.14);
}
.feature-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* เอฟเฟกต์ Focus ช่องกรอก */
.custom-input-group:focus-within {
  box-shadow: 0 0 0 0.2rem rgba(37, 99, 235, 0.15);
  border-radius: 0.375rem;
}
.custom-input-group:focus-within .form-control,
.custom-input-group:focus-within .input-group-text,
.custom-input-group:focus-within .btn {
  background-color: #ffffff !important;
  border-color: #3b82f6 !important;
}

.login-submit-btn {
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.login-submit-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 0.5rem 1rem rgba(37, 99, 235, 0.25) !important;
}

.role-chip {
  padding: 0.45rem 0.25rem;
  font-size: 0.78rem;
  font-weight: 600;
  transition: transform 0.15s ease;
}
.role-chip:hover {
  transform: translateY(-2px);
}

/* แอนิเมชันสั่นเมื่อกรอกรหัสผิด */
.shake-anim {
  animation: shake 0.4s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}
@keyframes shake {
  10%, 90% { transform: translateX(-2px); }
  20%, 80% { transform: translateX(4px); }
  30%, 50%, 70% { transform: translateX(-6px); }
  40%, 60% { transform: translateX(6px); }
}
</style>