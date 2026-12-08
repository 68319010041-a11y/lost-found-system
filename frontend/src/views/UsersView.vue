<script setup>
import { ref, onMounted } from 'vue'
import api from '../api/axios'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const users = ref([])
const newUser = ref({
  username: '',
  email: '',
  full_name: '',
  phone: '',
  password: '',
  role: 'staff'
})

async function loadUsers() {
  const res = await api.get('/admin/users')
  users.value = res.data
}

async function createUser() {
  try {
    await api.post('/admin/users', newUser.value)
    alert('สร้างบัญชีผู้ใช้งานสำเร็จ')
    newUser.value = { username: '', email: '', full_name: '', phone: '', password: '', role: 'staff' }
    loadUsers()
  } catch (err) {
    alert(err.response?.data?.message || 'เกิดข้อผิดพลาด')
  }
}

async function toggleActive(u) {
  try {
    await api.put(`/admin/users/${u.id}`, { is_active: !u.is_active })
    loadUsers()
  } catch (err) {
    alert(err.response?.data?.message || 'ไม่สามารถดำเนินการได้')
  }
}

async function changeRole(u, role) {
  try {
    await api.put(`/admin/users/${u.id}`, { role })
    loadUsers()
  } catch (err) {
    alert(err.response?.data?.message || 'ไม่สามารถเปลี่ยนสิทธิ์ได้')
  }
}

onMounted(loadUsers)
</script>

<template>
  <div class="container py-4">
    <h4 class="fw-bold mb-4"><i class="bi bi-people me-2 text-primary"></i>จัดการผู้ใช้งานและสิทธิ์ (RBAC)</h4>

    <!-- ฟอร์มเพิ่มผู้ใช้งาน -->
    <div class="card border-0 shadow-sm mb-4">
      <div class="card-header bg-white fw-bold">เพิ่มบัญชีผู้ใช้งานใหม่</div>
      <div class="card-body">
        <form @submit.prevent="createUser" class="row g-2">
          <div class="col-md-2">
            <input v-model="newUser.username" type="text" class="form-control" placeholder="Username" required />
          </div>
          <div class="col-md-2">
            <input v-model="newUser.full_name" type="text" class="form-control" placeholder="ชื่อ-นามสกุล" required />
          </div>
          <div class="col-md-2">
            <input v-model="newUser.email" type="email" class="form-control" placeholder="อีเมล" required />
          </div>
          <div class="col-md-2">
            <input v-model="newUser.password" type="password" class="form-control" placeholder="รหัสผ่าน" required />
          </div>
          <div class="col-md-2">
            <select v-model="newUser.role" class="form-select">
              <option value="staff">staff</option>
              <option value="customer">customer</option>
              <option v-if="auth.isSuperAdmin" value="Admin">Admin</option>
              <option v-if="auth.isSuperAdmin" value="SuperAdmin">SuperAdmin</option>
            </select>
          </div>
          <div class="col-md-2">
            <button type="submit" class="btn btn-primary w-100">สร้างบัญชี</button>
          </div>
        </form>
      </div>
    </div>

    <!-- ตารางรายชื่อผู้ใช้งาน -->
    <div class="card border-0 shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover mb-0 align-middle">
          <thead class="table-light">
            <tr>
              <th>Username</th>
              <th>ชื่อ-นามสกุล</th>
              <th>อีเมล / โทร</th>
              <th>ระดับสิทธิ์ (Role)</th>
              <th>สถานะ</th>
              <th class="text-end">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.id">
              <td class="fw-bold">{{ u.username }}</td>
              <td>{{ u.full_name }}</td>
              <td class="small">{{ u.email }}<br />{{ u.phone || '-' }}</td>
              <td>
                <select
                  v-if="auth.isSuperAdmin"
                  :value="u.role"
                  @change="e => changeRole(u, e.target.value)"
                  class="form-select form-select-sm w-auto"
                >
                  <option value="SuperAdmin">SuperAdmin</option>
                  <option value="Admin">Admin</option>
                  <option value="staff">staff</option>
                  <option value="customer">customer</option>
                </select>
                <span v-else class="badge bg-secondary">{{ u.role }}</span>
              </td>
              <td>
                <span class="badge" :class="u.is_active ? 'bg-success' : 'bg-danger'">
                  {{ u.is_active ? 'ใช้งานปกติ' : 'ถูกระงับ' }}
                </span>
              </td>
              <td class="text-end">
                <button
                  v-if="u.id !== auth.user.id"
                  @click="toggleActive(u)"
                  class="btn btn-sm"
                  :class="u.is_active ? 'btn-outline-danger' : 'btn-outline-success'"
                >
                  {{ u.is_active ? 'ระงับบัญชี' : 'เปิดใช้งาน' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>