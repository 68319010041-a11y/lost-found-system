<script setup>
import { ref, onMounted } from 'vue'
import api from '../api/axios'
import { useAuthStore } from '../stores/auth'
import { useLocaleStore } from '../stores/locale'

const auth = useAuthStore()
const locale = useLocaleStore()

const form = ref({
  full_name: auth.user?.full_name || '',
  email: auth.user?.email || '',
  phone: auth.user?.phone || ''
})

const passwordForm = ref({
  current_password: '',
  new_password: '',
  confirm_password: ''
})

const saving = ref(false)
const successMsg = ref('')
const errorMsg = ref('')

onMounted(async () => {
  await auth.fetchMe()
  if (auth.user) {
    form.value.full_name = auth.user.full_name || ''
    form.value.email = auth.user.email || ''
    form.value.phone = auth.user.phone || ''
  }
})

async function saveProfile() {
  successMsg.value = ''
  errorMsg.value = ''

  if (passwordForm.value.new_password && passwordForm.value.new_password !== passwordForm.value.confirm_password) {
    errorMsg.value = locale.isThai ? 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน' : 'New passwords do not match'
    return
  }

  saving.value = true
  try {
    const payload = {
      full_name: form.value.full_name,
      email: form.value.email,
      phone: form.value.phone
    }
    if (passwordForm.value.new_password) {
      payload.current_password = passwordForm.value.current_password
      payload.new_password = passwordForm.value.new_password
    }

    const res = await api.put('/auth/profile', payload)
    auth.updateUserLocal(res.data.user)
    passwordForm.value = { current_password: '', new_password: '', confirm_password: '' }
    successMsg.value = res.data.message
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'Error'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="container py-4">
    <div class="row justify-content-center">
      <div class="col-lg-7">
        <div class="card border-0 shadow-sm rounded-4 overflow-hidden bg-white">
          <div class="card-header bg-primary text-white p-4 border-0">
            <div class="d-flex align-items-center gap-3">
              <div class="bg-white text-primary rounded-circle d-flex align-items-center justify-content-center fw-bold fs-4" style="width: 54px; height: 54px;">
                {{ auth.user?.full_name?.charAt(0)?.toUpperCase() || 'U' }}
              </div>
              <div>
                <h5 class="fw-bold mb-1">{{ locale.t('profile_header') }}</h5>
                <div class="small opacity-75">
                  Username: <strong>{{ auth.user?.username }}</strong> • Role: <span class="badge bg-light text-primary">{{ auth.role }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="card-body p-4">
            <div v-if="successMsg" class="alert alert-success d-flex align-items-center py-2">
              <i class="bi bi-check-circle-fill me-2"></i>{{ successMsg }}
            </div>
            <div v-if="errorMsg" class="alert alert-danger d-flex align-items-center py-2">
              <i class="bi bi-exclamation-triangle-fill me-2"></i>{{ errorMsg }}
            </div>

            <form @submit.prevent="saveProfile">
              <h6 class="fw-bold text-primary mb-3">
                <i class="bi bi-person-vcard me-1"></i>{{ locale.t('profile_basic_info') }}
              </h6>

              <div class="row g-3 mb-4">
                <div class="col-md-6">
                  <label class="form-label small text-muted">Username</label>
                  <input type="text" class="form-control bg-light" :value="auth.user?.username" disabled />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">{{ locale.t('label_fullname') }}</label>
                  <input v-model="form.full_name" type="text" class="form-control" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">{{ locale.t('label_email') }}</label>
                  <input v-model="form.email" type="email" class="form-control" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">{{ locale.t('label_phone') }}</label>
                  <input v-model="form.phone" type="text" class="form-control" />
                </div>
              </div>

              <hr class="my-4" />

              <h6 class="fw-bold text-dark mb-3">
                <i class="bi bi-shield-lock me-1 text-warning"></i>{{ locale.t('profile_change_pass') }}
              </h6>

              <div class="row g-3 mb-4">
                <div class="col-12">
                  <label class="form-label small fw-semibold">{{ locale.isThai ? 'รหัสผ่านเดิม' : 'Current Password' }}</label>
                  <input
                    v-model="passwordForm.current_password"
                    type="password"
                    class="form-control"
                    :required="Boolean(passwordForm.new_password)"
                  />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">{{ locale.isThai ? 'รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)' : 'New Password (min 6 chars)' }}</label>
                  <input v-model="passwordForm.new_password" type="password" minlength="6" class="form-control" />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">{{ locale.isThai ? 'ยืนยันรหัสผ่านใหม่' : 'Confirm New Password' }}</label>
                  <input
                    v-model="passwordForm.confirm_password"
                    type="password"
                    minlength="6"
                    class="form-control"
                    :required="Boolean(passwordForm.new_password)"
                  />
                </div>
              </div>

              <div class="d-flex justify-content-between align-items-center pt-2">
                <router-link to="/my-activity" class="btn btn-light border px-4">
                  <i class="bi bi-arrow-left me-1"></i>{{ locale.t('btn_back') }}
                </router-link>
                <button :disabled="saving" type="submit" class="btn btn-primary fw-bold px-4 py-2">
                  <i class="bi bi-check2-circle me-1"></i>{{ locale.t('profile_save_btn') }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>