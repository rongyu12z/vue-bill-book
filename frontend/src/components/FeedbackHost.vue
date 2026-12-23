<script setup>
import { feedback } from '../composables/useFeedback'

function closeConfirm(yes) {
  feedback.confirm?.resolve(yes)
}
</script>

<template>
  <div class="toast-wrap">
    <div
      v-for="t in feedback.toasts"
      :key="t.id"
      :class="['toast', t.type, { hide: t.hiding }]"
    >
      <span class="ico">{{ t.icon }}</span>
      <span>{{ t.msg }}</span>
    </div>
  </div>

  <div v-if="feedback.confirm" class="modal-mask" @click.self="closeConfirm(false)">
    <div class="modal">
      <h4>{{ feedback.confirm.title }}</h4>
      <p>{{ feedback.confirm.msg }}</p>
      <div class="modal-actions">
        <button class="btn" @click="closeConfirm(false)">取消</button>
        <button class="btn btn-primary" @click="closeConfirm(true)">确定</button>
      </div>
    </div>
  </div>
</template>
