<script setup>
import { ref, onMounted } from 'vue'
import api from '../api/axios'

const logs = ref([])
const loading = ref(true)

onMounted(async () => {
  try {
    const res = await api.get('/admin/audit-logs')
    logs.value = res.data
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container py-4">
    <h4 class="fw-bold mb-4"><i class="bi bi-shield-check me-2 text-primary"></i>ประวัติการทำงานในระบบ (Audit Logs)</h4>

    <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>

    <div v-else class="card border-0 shadow-sm">
      <div class="table-responsive">
        <table class="table table-sm table-hover mb-0 align-middle">
          <thead class="table-light">
            <tr>
              <th>วันเวลา</th>
              <th>ผู้ดำเนินการ</th>
              <th>Action</th>
              <th>รายละเอียด</th>
              <th>IP Address</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in logs" :key="l.id">
              <td class="small text-muted">{{ new Date(l.created_at).toLocaleString('th-TH') }}</td>
              <td>
                <span class="fw-semibold">{{ l.username || 'System' }}</span>
                <span v-if="l.role" class="badge bg-secondary ms-1">{{ l.role }}</span>
              </td>
              <td><span class="badge bg-info text-dark">{{ l.action }}</span></td>
              <td class="small">{{ l.details }}</td>
              <td class="small text-muted">{{ l.ip_address || '-' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>