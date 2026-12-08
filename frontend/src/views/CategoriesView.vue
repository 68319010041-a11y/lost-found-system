<script setup>
import { ref, onMounted } from 'vue'
import api from '../api/axios'

const categories = ref([])
const name = ref('')
const icon = ref('bi-box-seam')

async function loadCategories() {
  const res = await api.get('/categories')
  categories.value = res.data
}

async function addCategory() {
  if (!name.value) return
  await api.post('/categories', { name: name.value, icon: icon.value })
  name.value = ''
  loadCategories()
}

async function deleteCategory(id) {
  if (!confirm('ยืนยันการลบหมวดหมู่นี้?')) return
  await api.delete(`/categories/${id}`)
  loadCategories()
}

onMounted(loadCategories)
</script>

<template>
  <div class="container py-4">
    <h4 class="fw-bold mb-4"><i class="bi bi-tags me-2 text-primary"></i>จัดการหมวดหมู่สิ่งของ</h4>

    <div class="card border-0 shadow-sm mb-4">
      <div class="card-body">
        <form @submit.prevent="addCategory" class="row g-2">
          <div class="col-md-6">
            <input v-model="name" type="text" class="form-control" placeholder="ชื่อหมวดหมู่ใหม่..." required />
          </div>
          <div class="col-md-4">
            <select v-model="icon" class="form-select">
              <option value="bi-box-seam">กล่องทั่วไป (bi-box-seam)</option>
              <option value="bi-phone">มือถือ/อิเล็กทรอนิกส์ (bi-phone)</option>
              <option value="bi-wallet2">กระเป๋าสตางค์ (bi-wallet2)</option>
              <option value="bi-key">กุญแจ/คีย์การ์ด (bi-key)</option>
              <option value="bi-watch">นาฬิกา/เครื่องประดับ (bi-watch)</option>
              <option value="bi-bag">กระเป๋า/เสื้อผ้า (bi-bag)</option>
              <option value="bi-book">หนังสือ/เอกสาร (bi-book)</option>
            </select>
          </div>
          <div class="col-md-2">
            <button type="submit" class="btn btn-primary w-100">เพิ่มหมวดหมู่</button>
          </div>
        </form>
      </div>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover mb-0 align-middle">
          <thead class="table-light">
            <tr>
              <th>ID</th>
              <th>ไอคอน</th>
              <th>ชื่อหมวดหมู่</th>
              <th class="text-end">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in categories" :key="c.id">
              <td>{{ c.id }}</td>
              <td><i class="bi fs-5 text-primary" :class="c.icon"></i></td>
              <td class="fw-semibold">{{ c.name }}</td>
              <td class="text-end">
                <button @click="deleteCategory(c.id)" class="btn btn-sm btn-outline-danger">ลบ</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>