<script setup>
import { ref, watch, onMounted } from 'vue'
import QRCode from 'qrcode'

const props = defineProps({
  item: { type: Object, required: true },
  show: { type: Boolean, default: false }
})
const emit = defineEmits(['close'])

const qrDataUrl = ref('')

async function generateQr() {
  if (!props.item) return
  const targetUrl = `${window.location.origin}/items/${props.item.id}`
  qrDataUrl.value = await QRCode.toDataURL(targetUrl, { width: 220, margin: 1 })
}

watch(() => props.item, generateQr, { immediate: true })
onMounted(generateQr)

function printTag() {
  window.print()
}
</script>

<template>
  <div v-if="show" class="modal fade show d-block" style="background: rgba(0,0,0,0.55)">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow">
        <div class="modal-header d-print-none">
          <h5 class="modal-title fw-bold">
            <i class="bi bi-qr-code me-2 text-primary"></i>ใบปะหน้าทรัพย์สิน (QR Tag)
          </h5>
          <button type="button" class="btn-close" @click="emit('close')"></button>
        </div>
        <div class="modal-body text-center p-4" id="printable-tag">
          <div class="border border-2 border-dark rounded p-3 mx-auto" style="max-width: 340px;">
            <div class="fw-bold text-uppercase small text-muted">LOST & FOUND PROPERTY TAG</div>
            <h4 class="fw-bold text-primary my-1">{{ item.tracking_code }}</h4>
            <span class="badge mb-2" :class="item.type === 'found' ? 'bg-success' : 'bg-danger'">
              {{ item.type === 'found' ? 'ของที่พบ (FOUND)' : 'ของหาย (LOST)' }}
            </span>
            <div class="my-2">
              <img v-if="qrDataUrl" :src="qrDataUrl" alt="QR Code" class="img-fluid" />
            </div>
            <div class="fw-bold">{{ item.title }}</div>
            <div class="small text-muted">สถานที่: {{ item.location }}</div>
            <div class="small text-muted">วันที่แจ้ง: {{ new Date(item.created_at).toLocaleDateString('th-TH') }}</div>
          </div>
        </div>
        <div class="modal-footer d-print-none">
          <button class="btn btn-secondary" @click="emit('close')">ปิด</button>
          <button class="btn btn-primary" @click="printTag">
            <i class="bi bi-printer me-1"></i>พิมพ์ใบปะหน้า
          </button>
        </div>
      </div>
    </div>
  </div>
</template>