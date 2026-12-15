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

// State สำหรับหน้าต่างแก้ไขข้อมูลผู้ใช้งาน
const editingUser = ref(null)
const savingEdit = ref(false)

function canManageTarget(u) {
  if (u.id === auth.user?.id) return false
  if (auth.role === 'Admin' && u.role === 'SuperAdmin') return false
  return true
}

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

function openEditModal(u) {
  editingUser.value = {
    id: u.id,
    username: u.username,
    full_name: u.full_name,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    is_active: Boolean(u.is_active),
    new_password: ''
  }
}

async function saveEditUser() {
  if (!editingUser.value) return
  savingEdit.value = true
  try {
    const payload = {
      username: editingUser.value.username,
      full_name: editingUser.value.full_name,
      email: editingUser.value.email,
      phone: editingUser.value.phone,
      role: editingUser.value.role,
      is_active: editingUser.value.is_active
    }
    if (editingUser.value.new_password) {
      payload.new_password = editingUser.value.new_password
    }
    await api.put(`/admin/users/${editingUser.value.id}`, payload)
    alert('บันทึกการแก้ไขข้อมูลผู้ใช้งานเรียบร้อยแล้ว')
    editingUser.value = null
    loadUsers()
  } catch (err) {
    alert(err.response?.data?.message || 'ไม่สามารถบันทึกข้อมูลได้')
  } finally {
    savingEdit.value = false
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
    loadUsers()
  }
}

async function deleteUser(u) {
  if (!confirm(`ยืนยันการลบบัญชี "${u.username}" (${u.full_name}) ออกจากระบบอย่างถาวรหรือไม่?`)) return
  try {
    const res = await api.delete(`/admin/users/${u.id}`)
    alert(res.data?.message || 'ลบบัญชีผู้ใช้งานเรียบร้อยแล้ว')
    loadUsers()
  } catch (err) {
    alert(err.response?.data?.message || 'ไม่สามารถลบบัญชีได้')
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
              <option value="Admin">Admin</option>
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
              <td class="fw-bold">
                {{ u.username }}
                <span v-if="u.id === auth.user?.id" class="badge bg-primary-subtle text-primary ms-1">คุณ</span>
              </td>
              <td>{{ u.full_name }}</td>
              <td class="small">{{ u.email }}<br />{{ u.phone || '-' }}</td>
              <td>
                <select
                  v-if="canManageTarget(u)"
                  :value="u.role"
                  @change="e => changeRole(u, e.target.value)"
                  class="form-select form-select-sm w-auto"
                >
                  <option v-if="auth.isSuperAdmin" value="SuperAdmin">SuperAdmin</option>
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
                <div v-if="canManageTarget(u)" class="btn-group btn-group-sm">
                  <button @click="openEditModal(u)" class="btn btn-outline-primary" title="แก้ไขข้อมูล">
                    <i class="bi bi-pencil-square me-1"></i>แก้ไข
                  </button>
                  <button
                    @click="toggleActive(u)"
                    class="btn"
                    :class="u.is_active ? 'btn-outline-warning text-dark' : 'btn-outline-success'"
                  >
                    {{ u.is_active ? 'ระงับ' : 'เปิดใช้' }}
                  </button>
                  <button @click="deleteUser(u)" class="btn btn-outline-danger" title="ลบบัญชี">
                    <i class="bi bi-trash"></i>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- หน้าต่าง Modal แก้ไขข้อมูลผู้ใช้งาน -->
    <div v-if="editingUser" class="modal d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content border-0 shadow">
          <div class="modal-header">
            <h5 class="modal-title fw-bold">
              <i class="bi bi-person-gear me-2 text-primary"></i>แก้ไขข้อมูลผู้ใช้งาน: {{ editingUser.username }}
            </h5>
            <button type="button" class="btn-close" @click="editingUser = null"></button>
          </div>
          <form @submit.prevent="saveEditUser">
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label small fw-semibold">ชื่อผู้ใช้ (Username) *</label>
                <input v-model="editingUser.username" type="text" class="form-control" required />
              </div>
              <div class="mb-3">
                <label class="form-label small fw-semibold">ชื่อ-นามสกุล *</label>
                <input v-model="editingUser.full_name" type="text" class="form-control" required />
              </div>
              <div class="row g-2 mb-3">
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">อีเมล *</label>
                  <input v-model="editingUser.email" type="email" class="form-control" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">เบอร์โทรศัพท์</label>
                  <input v-model="editingUser.phone" type="text" class="form-control" />
                </div>
              </div>
              <div class="row g-2 mb-3">
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">ระดับสิทธิ์ (Role)</label>
                  <select v-model="editingUser.role" class="form-select">
                    <option v-if="auth.isSuperAdmin" value="SuperAdmin">SuperAdmin</option>
                    <option value="Admin">Admin</option>
                    <option value="staff">staff</option>
                    <option value="customer">customer</option>
                  </select>
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">สถานะบัญชี</label>
                  <select v-model="editingUser.is_active" class="form-select">
                    <option :value="true">ใช้งานปกติ</option>
                    <option :value="false">ระงับการใช้งาน</option>
                  </select>
                </div>
              </div>
              <div class="mb-2">
                <label class="form-label small fw-semibold">ตั้งรหัสผ่านใหม่ (เว้นว่างไว้หากไม่ต้องการเปลี่ยน)</label>
                <input
                  v-model="editingUser.new_password"
                  type="password"
                  minlength="6"
                  class="form-control"
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-light" @click="editingUser = null">ยกเลิก</button>
              <button type="submit" :disabled="savingEdit" class="btn btn-primary fw-bold">
                {{ savingEdit ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>
